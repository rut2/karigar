import { existsSync, mkdirSync, readFileSync, readSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import path from "node:path";
import {
  createApplication,
  type SprintState,
  type StateStore,
  type StoredRun,
} from "@karigar/application";
import { clickUpWatchConfigSchema } from "@karigar/contracts";
import { createClickUpBroker } from "@karigar/integration-clickup";
import { createSqliteStore } from "@karigar/storage-sqlite";
import {
  runSession,
  type RunView,
  type SessionApp,
  type SessionIO,
  type SessionProbe,
} from "./session.ts";
import { developProject } from "./develop.ts";
import { initProject } from "./init.ts";
import { bindRequirement } from "./requirement.ts";

const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;

export type SessionHandles = { clickup: string; github: string };

export type SessionHostOptions = {
  tty?: boolean;
  ask?: (prompt: string) => string | null;
  actor?: string;
  approvers?: string[];
  probes?: SessionProbe[];
  readTickets?: SessionIO["readTickets"];
  roster?: (directory: string, requirement: string) => { exitCode: number; stdout: string };
  openBoard?: (directory: string) => string;
};

export function sessionStoreFile(directory: string): string {
  return path.join(directory, ".karigar-local", "karigar.sqlite");
}

export function saveSessionHandles(directory: string, handles: SessionHandles): void {
  const file = path.join(directory, ".karigar", "connectors.json");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ clickup: handles.clickup, github: handles.github }));
}

export function readSessionHandles(directory: string): SessionHandles | undefined {
  const file = path.join(directory, ".karigar", "connectors.json");
  if (!existsSync(file)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as Partial<SessionHandles>;
    if (typeof parsed.clickup !== "string" || typeof parsed.github !== "string") return undefined;
    return { clickup: parsed.clickup, github: parsed.github };
  } catch {
    return undefined;
  }
}

export function validateProjectPack(directory: string): { ok: boolean; sentence: string } {
  const file = path.join(directory, ".karigar", "pack.yaml");
  if (!existsSync(file)) return { ok: false, sentence: "The project pack is missing." };
  const text = readFileSync(file, "utf8");
  if (text.includes("schemaVersion: 1") && text.includes("kind: karigar.pack")) {
    return { ok: true, sentence: "Pack checks out." };
  }
  return { ok: false, sentence: "The project pack did not check out." };
}

export async function preloadSessionTickets(
  directory: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true; tickets: { n: number; name: string; body: string }[] } | { ok: false }> {
  const handles = readSessionHandles(directory);
  if (!handles || handles.clickup === "skipped" || !ENV_NAME.test(handles.clickup)) return { ok: false };
  const token = process.env[handles.clickup];
  if (!token) return { ok: false };
  const configFile = path.join(directory, ".karigar", "clickup.yaml");
  if (!existsSync(configFile)) return { ok: false };
  const parsed = clickUpWatchConfigSchema.safeParse(parseFlatYaml(readFileSync(configFile, "utf8")));
  if (!parsed.success) return { ok: false };
  try {
    const broker = createClickUpBroker({ fetch: fetchImpl, token });
    const listed = await broker.listOpen(parsed.data.listId);
    if (listed.outcome !== "succeeded") return { ok: false };
    const tickets = listed.tasks
      .filter((task) => task.status === "Ready" && task.tags.includes("karigar"))
      .map((task, index) => ({ n: index + 1, name: task.name, body: task.description || task.name }));
    if (tickets.length === 0) return { ok: false };
    return { ok: true, tickets };
  } catch {
    return { ok: false };
  }
}

export function openSession(
  directory: string,
  options: SessionHostOptions = {},
): { exitCode: number; stdout: string } {
  const tty = options.tty ?? Boolean(process.stdin.isTTY);
  const actor = options.actor ?? userInfo().username;
  const probes = options.probes ?? [];
  const ask = options.ask ?? readLine;
  const stream = options.ask === undefined && tty;
  const io: SessionIO = {
    tty,
    ask,
    write(text) {
      if (!stream) return;
      process.stdout.write(text.endsWith("\n") ? text : `${text}\n`);
    },
    actor: () => actor,
    probes: () => probes,
    packPresent: () => existsSync(path.join(directory, ".karigar", "pack.yaml")),
    initProject: () => initProject(directory),
    validatePack: () => validateProjectPack(directory),
    readTickets: options.readTickets ?? (() => ({ ok: false })),
    saveHandles: (handles) => saveSessionHandles(directory, handles),
    startRoster(requirement) {
      if (options.roster) return options.roster(directory, requirement);
      bindRequirement(directory, requirement);
      return developProject(directory, { interactive: tty, ask: options.ask ?? askLine });
    },
    openBoard: tty && options.openBoard ? () => options.openBoard!(directory) : undefined,
  };
  if (!tty) return runSession(io, unusedApp());

  const store = sqliteStateStore(sessionStoreFile(directory));
  try {
    return runSession(io, sessionApp(store, actor, options.approvers ?? [actor]));
  } finally {
    store.close();
  }
}

function sessionApp(store: StateStore & { close(): void }, actor: string, approvers: string[]): SessionApp {
  const deps = {
    store,
    runtime: {
      execute() {},
      reconcile() {
        return { outcome: "succeeded" as const };
      },
      calls: [] as string[],
    },
    integration: { upsert() {}, calls: [] as string[] },
    shared: false,
    actor,
    approvers,
    allowProductionDeployment: false as const,
  };
  const application = createApplication(deps);
  const view = (stored: StoredRun | undefined): RunView | undefined => {
    if (!stored) return undefined;
    return {
      id: stored.id,
      status: stored.run.status,
      decisionId: stored.run.humanReviews[0],
      hash: stored.run.gatesPassed[0] ?? stored.run.staleGates[0],
      acceptedLlmKeys: stored.run.acceptedLlmKeys,
      gatesPassed: stored.run.gatesPassed,
      unknownKeys: stored.run.unknownKeys,
    };
  };
  const latest = () => {
    const version = store.version();
    if (version < 1) return undefined;
    return store.read(`run-${version}`);
  };
  return {
    previewInit() {},
    ceremony(input) {
      const result = application.ceremony({ type: input.type, goal: input.goal, position: input.position });
      return { ok: result.ok, error: result.error };
    },
    sprint() {
      const sprint = application.sprint();
      return { goal: sprint.goal, ceremonies: sprint.ceremonies, skillPin: sprint.skillPin };
    },
    previewRun() {
      const sprint = application.sprint();
      createApplication({ ...deps, dryRun: true }).run({
        projectId: "local",
        requirement: sprint.goal,
        workflowHash: "feature",
        skillPin: sprint.skillPin,
      });
    },
    run(input) {
      const existing = latest();
      if (existing) return { ok: true, runId: existing.id };
      const result = application.run({
        projectId: "local",
        requirement: input.requirement,
        workflowHash: input.workflowId,
        skillPin: input.skillPin,
      });
      return { ok: result.ok, runId: result.run?.id, error: result.error };
    },
    active() {
      return view(latest());
    },
    status(id) {
      return view(store.read(id));
    },
    graph() {
      return { stages: [] };
    },
    decisions(id) {
      return application.decisions(id);
    },
    evidence() {
      return {};
    },
    skillsPending() {
      return application.skillsPending();
    },
    pause(id) {
      const result = application.pause(id);
      return { ok: result.ok, error: result.error };
    },
    resume(id) {
      return { ok: application.resume(id).ok };
    },
    cancel(id) {
      return { ok: application.cancel(id).ok };
    },
    retry(id) {
      const result = application.retry(id);
      return { ok: result.ok, error: result.error };
    },
    answer(id, decisionId) {
      const result = application.answer(id, decisionId);
      return { ok: result.ok, error: result.error };
    },
    approve(id, hash) {
      const result = application.approve(id, hash);
      return { ok: result.ok, error: result.error };
    },
    reject(id) {
      const result = application.reject(id);
      return { ok: result.ok, error: result.error };
    },
    pinSkills(id) {
      const result = application.pinSkills(
        { participants: [], ownerAgrees: false, executing: false, evalPass: false, governance: false },
        { id },
      );
      return { ok: result.ok, error: result.error };
    },
  };
}

function sqliteStateStore(file: string): StateStore & { close(): void } {
  const db = createSqliteStore(file);
  return {
    commit(record, outbox) {
      return db.commit(record, outbox);
    },
    read(id) {
      return db.read(id) as StoredRun | undefined;
    },
    version() {
      return db.version();
    },
    readSprint() {
      const sprint = db.readSprint();
      if (!sprint || typeof sprint !== "object") return undefined;
      return sprint as SprintState;
    },
    commitSprint(state) {
      return db.commitSprint(state);
    },
    close() {
      db.close();
    },
  };
}

function unusedApp(): SessionApp {
  const refuse = () => {
    throw new Error("session called the application without a tty");
  };
  return {
    previewInit: refuse,
    ceremony: refuse,
    sprint: refuse,
    previewRun: refuse,
    run: refuse,
    active: refuse,
    status: refuse,
    graph: refuse,
    decisions: refuse,
    evidence: refuse,
    skillsPending: refuse,
    pause: refuse,
    resume: refuse,
    cancel: refuse,
    retry: refuse,
    answer: refuse,
    approve: refuse,
    reject: refuse,
    pinSkills: refuse,
  };
}

export function askLine(prompt: string): string | null {
  process.stdout.write(prompt.endsWith("\n") ? prompt : `${prompt}\n`);
  return readLine();
}

function readLine(): string | null {
  const chunks: Buffer[] = [];
  const buffer = Buffer.alloc(256);
  while (true) {
    let read: number;
    try {
      read = readSync(0, buffer, 0, buffer.length, null);
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code === "EAGAIN" || code === "EWOULDBLOCK") continue;
      return null;
    }
    if (read === 0) {
      if (chunks.length === 0) return null;
      return Buffer.concat(chunks).toString("utf8").replace(/\r$/, "");
    }
    const slice = buffer.subarray(0, read);
    const newline = slice.indexOf(0x0a);
    if (newline >= 0) {
      chunks.push(slice.subarray(0, newline));
      return Buffer.concat(chunks).toString("utf8").replace(/\r$/, "");
    }
    chunks.push(Buffer.from(slice));
  }
}

function parseFlatYaml(text: string): Record<string, string> {
  const record: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf(":");
    if (index <= 0) continue;
    let value = trimmed.slice(index + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    record[trimmed.slice(0, index).trim()] = value;
  }
  return record;
}
