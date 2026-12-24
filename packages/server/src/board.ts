import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApplication, type StateStore } from "@karigar/application";
import { createSqliteStore } from "@karigar/storage-sqlite";
import { DEFAULT_ROLES, ROLE_MISSIONS } from "@karigar/team-default";

export const BOARD_HOST = "127.0.0.1";
export const BOARD_PORT = 4317;

const COMMANDS = new Set([
  "init",
  "validate",
  "ceremony",
  "run",
  "pause",
  "resume",
  "cancel",
  "retry",
  "approve",
  "reject",
  "answer",
  "queueRequirement",
  "setBudget",
  "setWake",
  "setMission",
  "assignRequirement",
  "pinSkills",
]);

const PACK = `schemaVersion: 1
kind: karigar.pack
id: project
version: 1.0.0
contents:
  roles: ./roles
  skills: ./skills
  workflows: ./workflows
  ceremonies: ./ceremonies
  policies: ./policies
`;

type Application = ReturnType<typeof createApplication>;

export type BoardHandlerOptions = {
  application: () => Application;
  dry: () => Application;
  actor: string;
  directory: string;
  staticDir: string;
  version: () => number;
};

type Reply = { status: number; body: unknown };

export function createBoardHandler(options: BoardHandlerOptions) {
  const seen = new Map<string, { status: number; body: string }>();
  return (req: IncomingMessage, res: ServerResponse) => {
    void handle(req, res, options, seen).catch(() => {
      send(res, 400, { ok: false, error: "validation" });
    });
  };
}

export function startBoard(options: {
  directory: string;
  actor?: string;
  port?: number;
  staticDir?: string;
  wake?: boolean;
}): Promise<{ url: string; already: boolean; close: () => Promise<void> }> {
  const actor = options.actor ?? userInfo().username;
  const directory = options.directory;
  const file = path.join(directory, ".karigar-local", "karigar.sqlite");
  const db = createSqliteStore(file);
  const store: StateStore = {
    commit: (record, outbox) => db.commit(record, outbox),
    read: (id) => db.read(id) as ReturnType<StateStore["read"]>,
    version: () => db.version(),
    readSprint: () => db.readSprint() as ReturnType<StateStore["readSprint"]>,
    commitSprint: (state) => db.commitSprint(state),
  };
  const runtime = {
    execute() {},
    reconcile() {
      return { outcome: "succeeded" as const };
    },
    calls: [] as string[],
  };
  const integration = { upsert() {}, calls: [] as string[] };
  const base = {
    store,
    runtime,
    integration,
    shared: false as const,
    actor,
    approvers: [actor],
    allowProductionDeployment: false as const,
    roles: DEFAULT_ROLES,
  };
  const live = createApplication(base);
  const handler = createBoardHandler({
    application: () => live,
    dry: () => createApplication({ ...base, dryRun: true }),
    actor,
    directory,
    staticDir: options.staticDir ?? defaultStaticDir(),
    version: () => db.version(),
  });
  const server = createServer(handler);
  const port = options.port ?? BOARD_PORT;
  const urlFile = path.join(directory, ".karigar-local", "board.url");
  return new Promise((resolve, reject) => {
    server.once("error", (error: NodeJS.ErrnoException) => {
      db.close();
      if (error.code !== "EADDRINUSE") {
        reject(error);
        return;
      }
      const existing = existsSync(urlFile)
        ? readFileSync(urlFile, "utf8").trim()
        : "";
      resolve({
        url: existing || `http://${BOARD_HOST}:${BOARD_PORT}`,
        already: true,
        close: () => Promise.resolve(),
      });
    });
    server.listen(port, BOARD_HOST, () => {
      const address = server.address();
      const bound =
        typeof address === "object" && address ? address.port : port;
      const url = `http://${BOARD_HOST}:${bound}`;
      mkdirSync(path.dirname(urlFile), { recursive: true });
      writeFileSync(urlFile, url);
      const timer =
        options.wake === false
          ? undefined
          : setInterval(() => {
              live.wakeTick(Date.now());
            }, 5_000);
      timer?.unref();
      resolve({
        url,
        already: false,
        close: () =>
          new Promise((done) => {
            if (timer) clearInterval(timer);
            db.close();
            server.close(() => done());
          }),
      });
    });
  });
}

export function defaultStaticDir(): string {
  const bundled = fileURLToPath(new URL("./public/", import.meta.url));
  if (existsSync(bundled)) return bundled;
  return fileURLToPath(new URL("../../web/public/", import.meta.url));
}

async function handle(
  req: IncomingMessage,
  res: ServerResponse,
  options: BoardHandlerOptions,
  seen: Map<string, { status: number; body: string }>,
) {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (
    req.method === "GET" &&
    (url.pathname === "/" || url.pathname === "/index.html")
  ) {
    sendFile(
      res,
      options,
      "index.html",
      "text/html; charset=utf-8",
      options.actor,
    );
    return;
  }
  if (req.method === "GET" && url.pathname === "/board.css") {
    sendFile(res, options, "board.css", "text/css; charset=utf-8");
    return;
  }
  const actor = req.headers["x-karigar-actor"];
  if (actor !== options.actor) {
    send(res, 403, {
      ok: false,
      error: actor ? "unauthorized" : "missing_actor",
    });
    return;
  }
  if (req.method === "GET" && url.pathname === "/events") {
    const payload = JSON.stringify({
      status: latest(options),
      sprint: options.application().sprint(),
      intake: readIntakeBoard(options.directory),
    });
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
    });
    res.write(`data: ${payload}\n\n`);
    if (url.searchParams.get("once") === "1") res.end();
    return;
  }
  if (req.method === "GET" && url.pathname.startsWith("/queries/")) {
    const name = url.pathname.slice("/queries/".length);
    send(res, 200, query(options, name, url));
    return;
  }
  if (req.method === "POST" && url.pathname.startsWith("/commands/")) {
    const name = url.pathname.slice("/commands/".length);
    const key = req.headers["idempotency-key"];
    if (typeof key !== "string" || !key) {
      send(res, 400, { ok: false, error: "validation" });
      return;
    }
    const prior = seen.get(key);
    if (prior) {
      res.writeHead(prior.status, {
        "content-type": "application/json; charset=utf-8",
      });
      res.end(prior.body);
      return;
    }
    if (!COMMANDS.has(name)) {
      send(res, 404, { ok: false, error: "validation" });
      return;
    }
    const text = await readBody(req);
    let input: Record<string, unknown> = {};
    if (text.trim()) {
      const parsed = JSON.parse(text) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        send(res, 400, { ok: false, error: "validation" });
        return;
      }
      input = parsed as Record<string, unknown>;
    }
    const reply = command(options, name, input);
    const body = JSON.stringify(reply.body);
    seen.set(key, { status: reply.status, body });
    res.writeHead(reply.status, {
      "content-type": "application/json; charset=utf-8",
    });
    res.end(body);
    return;
  }
  send(res, 404, { ok: false, error: "validation" });
}

function query(options: BoardHandlerOptions, name: string, url: URL): unknown {
  const application = options.application();
  const id = url.searchParams.get("id") ?? latestId(options);
  if (name === "status") return id ? (application.status(id) ?? null) : null;
  if (name === "graph")
    return id ? application.graph(id) : { status: undefined, stale: [] };
  if (name === "decisions") return id ? application.decisions(id) : [];
  if (name === "evidence")
    return id
      ? application.evidence(id, url.searchParams.get("hash") ?? "")
      : [];
  if (name === "sprint") return application.sprint();
  if (name === "intake") return readIntakeBoard(options.directory);
  if (name === "thread") return id ? (application.thread(id) ?? null) : null;
  if (name === "skillsPending") return application.skillsPending();
  if (name === "roster") {
    return {
      roles: DEFAULT_ROLES.map((role) => ({
        id: role,
        mission: ROLE_MISSIONS[role],
      })),
    };
  }
  return { ok: false, error: "validation" };
}

function command(
  options: BoardHandlerOptions,
  name: string,
  input: Record<string, unknown>,
): Reply {
  const dryRun = input.dryRun === true;
  const application = dryRun ? options.dry() : options.application();
  if (name === "init")
    return { status: 200, body: initPack(options.directory, dryRun) };
  if (name === "validate")
    return { status: 200, body: validatePack(options.directory) };
  if (name === "ceremony") {
    return {
      status: 200,
      body: application.ceremony({
        type: stringField(input.type) || "sprint-planning",
        goal: stringField(input.goal),
        position: stringField(input.position),
        empty: input.empty === true,
      }),
    };
  }
  if (name === "run") {
    const requirement = stringField(input.requirement).trim();
    if (!requirement)
      return { status: 400, body: { ok: false, error: "validation" } };
    return {
      status: 200,
      body: application.run({
        projectId: "local",
        requirement,
        workflowHash: stringField(input.workflowHash) || "feature",
        skillPin: stringField(input.skillPin),
      }),
    };
  }
  if (name === "queueRequirement") {
    return {
      status: 200,
      body: application.queueRequirement({ text: stringField(input.text) }),
    };
  }
  if (name === "setBudget") {
    return {
      status: 200,
      body: application.setBudget({
        currency: stringField(input.currency),
        maxKnownCost:
          typeof input.maxKnownCost === "number"
            ? input.maxKnownCost
            : Number.NaN,
        allowProductionDeployment:
          typeof input.allowProductionDeployment === "boolean"
            ? input.allowProductionDeployment
            : undefined,
        roleId: stringField(input.roleId) || undefined,
      }),
    };
  }
  if (name === "setWake") {
    return {
      status: 200,
      body: application.setWake({
        intervalMinutes:
          typeof input.intervalMinutes === "number"
            ? input.intervalMinutes
            : Number.NaN,
        roleId: stringField(input.roleId) || undefined,
      }),
    };
  }
  if (name === "setMission") {
    return {
      status: 200,
      body: application.setMission({ text: stringField(input.text) }),
    };
  }
  if (name === "assignRequirement") {
    return {
      status: 200,
      body: application.assignRequirement({
        id: stringField(input.id),
        roleId: stringField(input.roleId),
      }),
    };
  }
  if (name === "pinSkills") {
    return {
      status: 200,
      body: application.pinSkills(
        {
          participants: [],
          ownerAgrees: false,
          executing: false,
          evalPass: false,
          governance: false,
        },
        { id: stringField(input.id) || "pending" },
      ),
    };
  }
  const id = stringField(input.id);
  if (!id) return { status: 400, body: { ok: false, error: "validation" } };
  if (name === "pause") return { status: 200, body: application.pause(id) };
  if (name === "resume") return { status: 200, body: application.resume(id) };
  if (name === "cancel") return { status: 200, body: application.cancel(id) };
  if (name === "retry") return { status: 200, body: application.retry(id) };
  if (name === "approve")
    return {
      status: 200,
      body: application.approve(id, stringField(input.hash)),
    };
  if (name === "reject") return { status: 200, body: application.reject(id) };
  if (name === "answer") {
    return {
      status: 200,
      body: application.answer(
        id,
        stringField(input.decisionId),
        stringField(input.text),
      ),
    };
  }
  return { status: 404, body: { ok: false, error: "validation" } };
}

function initPack(
  directory: string,
  dryRun: boolean,
): { ok: true; wrote: string[] } {
  const target = path.join(directory, ".karigar", "pack.yaml");
  if (existsSync(target) || dryRun) return { ok: true, wrote: [] };
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, PACK);
  return { ok: true, wrote: [target] };
}

function validatePack(directory: string): { ok: boolean; error?: string } {
  const target = path.join(directory, ".karigar", "pack.yaml");
  if (!existsSync(target)) return { ok: false, error: "validation" };
  const text = readFileSync(target, "utf8");
  if (text.includes("schemaVersion: 1") && text.includes("kind: karigar.pack"))
    return { ok: true };
  return { ok: false, error: "validation" };
}

const INTAKE_COLUMNS = new Set(["backlog", "doing", "waiting", "done"]);

function readIntakeBoard(directory: string): {
  tag: string;
  cards: {
    id: string;
    name: string;
    url: string;
    column: string;
    detail: string;
  }[];
} {
  const empty = {
    tag: "",
    cards: [] as {
      id: string;
      name: string;
      url: string;
      column: string;
      detail: string;
    }[],
  };
  const file = path.join(directory, ".karigar-local", "intake-board.json");
  if (!existsSync(file)) return empty;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return empty;
    const record = parsed as { tag?: unknown; cards?: unknown };
    const cards = Array.isArray(record.cards)
      ? record.cards.flatMap((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item))
            return [];
          const card = item as Record<string, unknown>;
          if (typeof card.id !== "string" || card.id.length === 0) return [];
          if (typeof card.name !== "string" || card.name.length === 0)
            return [];
          if (typeof card.url !== "string" || card.url.length === 0) return [];
          if (
            typeof card.column !== "string" ||
            !INTAKE_COLUMNS.has(card.column)
          )
            return [];
          if (typeof card.detail !== "string") return [];
          return [
            {
              id: card.id,
              name: card.name,
              url: card.url,
              column: card.column,
              detail: card.detail,
            },
          ];
        })
      : [];
    return { tag: typeof record.tag === "string" ? record.tag : "", cards };
  } catch {
    return empty;
  }
}

function latest(options: BoardHandlerOptions) {
  const id = latestId(options);
  return id ? (options.application().status(id) ?? null) : null;
}

function latestId(options: BoardHandlerOptions): string | undefined {
  for (let n = options.version(); n >= 1; n -= 1) {
    if (options.application().status(`run-${n}`)) return `run-${n}`;
  }
  return undefined;
}

function stringField(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function sendFile(
  res: ServerResponse,
  options: BoardHandlerOptions,
  name: string,
  type: string,
  actor?: string,
) {
  const file = path.join(options.staticDir, name);
  if (!existsSync(file)) {
    send(res, 404, { ok: false, error: "validation" });
    return;
  }
  const text = readFileSync(file, "utf8");
  res.writeHead(200, { "content-type": type });
  res.end(actor ? text.replaceAll("__KARIGAR_ACTOR__", actor) : text);
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
