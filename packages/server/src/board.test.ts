import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { initialRun } from "@karigar/core";
import { createSqliteStore } from "@karigar/storage-sqlite";
import { afterEach, expect, it } from "vitest";
import { startBoard } from "./board.ts";

const directories: string[] = [];
const closers: Array<() => Promise<void>> = [];

function workspace(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-board-"));
  directories.push(directory);
  return directory;
}

afterEach(async () => {
  for (const close of closers.splice(0)) await close();
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

it("serves the board and refuses anything outside the allowlist", async () => {
  const directory = workspace();
  const board = await startBoard({
    directory,
    actor: "ada",
    port: 0,
    wake: false,
  });
  closers.push(board.close);
  const page = await fetch(board.url);
  const html = await page.text();
  expect(page.status).toBe(200);
  expect(html).toContain('id="board"');
  expect(html).toContain('content="ada"');
  expect(html).toContain("Tell me your answer.");
  expect(html).not.toContain("__KARIGAR_ACTOR__");

  const missing = await fetch(`${board.url}/commands/run`, { method: "POST" });
  expect(missing.status).toBe(403);
  expect(await missing.json()).toMatchObject({ error: "missing_actor" });
  const stranger = await post(
    board.url,
    "eve",
    "run",
    { requirement: "Nope" },
    "stranger",
  );
  expect(stranger.status).toBe(403);

  const store = createSqliteStore(
    path.join(directory, ".karigar-local", "karigar.sqlite"),
  );
  const version = store.version();
  const sprint = await get(board.url, "ada", "/queries/sprint");
  expect(sprint.status).toBe(200);
  expect(store.version()).toBe(version);
  store.close();

  const preview = await post(
    board.url,
    "ada",
    "ceremony",
    {
      type: "sprint-planning",
      goal: "Preview only",
      position: "ada",
      dryRun: true,
    },
    "preview",
  );
  expect(preview.body).toMatchObject({
    ok: true,
    sprint: { goal: "Preview only" },
  });
  const afterPreview = createSqliteStore(
    path.join(directory, ".karigar-local", "karigar.sqlite"),
  );
  expect(afterPreview.readSprint()).toBeUndefined();
  expect(afterPreview.version()).toBe(0);
  afterPreview.close();

  const blocked = await post(board.url, "ada", "production", {}, "prod");
  expect(blocked.status).toBe(404);
  const bare = await fetch(`${board.url}/commands/run`, {
    method: "POST",
    headers: { "x-karigar-actor": "ada", "content-type": "application/json" },
    body: JSON.stringify({ requirement: "Missing key" }),
  });
  expect(bare.status).toBe(400);
  const empty = await post(
    board.url,
    "ada",
    "run",
    { requirement: "  " },
    "empty",
  );
  expect(empty.body).toMatchObject({ ok: false, error: "validation" });

  const roster = await get(board.url, "ada", "/queries/roster");
  expect(
    roster.body.roles.some(
      (role: { id: string }) => role.id === "delivery-manager",
    ),
  ).toBe(true);
  const queued = await post(
    board.url,
    "ada",
    "queueRequirement",
    { text: "Second" },
    "queue",
  );
  expect(queued.body.sprint.backlog).toEqual([{ id: "Q-1", text: "Second" }]);
  const runs = createSqliteStore(
    path.join(directory, ".karigar-local", "karigar.sqlite"),
  );
  expect(runs.version()).toBe(0);
  runs.close();

  const budget = await post(
    board.url,
    "ada",
    "setBudget",
    { currency: "USD", maxKnownCost: 5, allowProductionDeployment: false },
    "budget-no",
  );
  expect(budget.body).toMatchObject({ ok: false, error: "unauthorized" });
  const saved = await post(
    board.url,
    "ada",
    "setBudget",
    { currency: "USD", maxKnownCost: 5 },
    "budget-yes",
  );
  expect(saved.body.sprint.budget).toMatchObject({
    maxKnownCost: 5,
    unknownCostPolicy: "pause-before-new-task",
  });

  const created = await post(board.url, "ada", "init", {}, "init");
  expect(created.body.wrote).toHaveLength(1);
  expect(readFileSync(created.body.wrote[0], "utf8")).toContain(
    "kind: karigar.pack",
  );
  const checked = await post(board.url, "ada", "validate", {}, "validate");
  expect(checked.body).toMatchObject({ ok: true });

  const events = await fetch(`${board.url}/events?once=1`, {
    headers: { "x-karigar-actor": "ada" },
  });
  expect(await events.text()).toContain("data: ");
  const intake = await get(board.url, "ada", "/queries/intake");
  expect(intake.body).toEqual({ tag: "", cards: [] });

  const again = await startBoard({
    directory,
    actor: "ada",
    port: Number(new URL(board.url).port),
    wake: false,
  });
  expect(again.already).toBe(true);
  expect(again.url).toBe(board.url);
  await again.close();
});

it("shows a saved intake snapshot and ignores a broken file", async () => {
  const directory = workspace();
  const board = await startBoard({
    directory,
    actor: "ada",
    port: 0,
    wake: false,
  });
  closers.push(board.close);
  const local = path.join(directory, ".karigar-local");
  mkdirSync(local, { recursive: true });
  const file = path.join(local, "intake-board.json");
  writeFileSync(file, "{");
  const broken = await get(board.url, "ada", "/queries/intake");
  expect(broken.body).toEqual({ tag: "", cards: [] });
  writeFileSync(
    file,
    JSON.stringify({
      tag: "karigar-ready",
      cards: [
        {
          id: "t1",
          name: "Ship the preview",
          url: "https://app.clickup.com/t/t1",
          column: "doing",
          detail: "Now implement. Run develop.",
        },
        {
          id: "",
          name: "drop",
          url: "https://app.clickup.com/t/x",
          column: "backlog",
          detail: "",
        },
      ],
    }),
  );
  const live = await fetch(`${board.url}/events?once=1`, {
    headers: { "x-karigar-actor": "ada" },
  });
  const payload = JSON.parse((await live.text()).replace(/^data: /, "").trim());
  expect(payload.intake).toEqual({
    tag: "karigar-ready",
    cards: [
      {
        id: "t1",
        name: "Ship the preview",
        url: "https://app.clickup.com/t/t1",
        column: "doing",
        detail: "Now implement. Run develop.",
      },
    ],
  });
});

it("answers one decision, replays that answer, and refuses a stale gate", async () => {
  const directory = workspace();
  const db = createSqliteStore(
    path.join(directory, ".karigar-local", "karigar.sqlite"),
  );
  db.commit(
    {
      id: "run-1",
      projectId: "local",
      requirement: "Fix the login",
      workflowHash: "feature",
      skillPin: "pin-1",
      run: initialRun({
        status: "waiting_human",
        humanReviews: ["DEC-1"],
        gatesPassed: ["new"],
        staleGates: ["old"],
      }),
    },
    [],
  );
  db.close();
  const board = await startBoard({
    directory,
    actor: "ada",
    port: 0,
    wake: false,
  });
  closers.push(board.close);
  const first = await post(
    board.url,
    "ada",
    "answer",
    { id: "run-1", decisionId: "DEC-1" },
    "answer-1",
  );
  expect(first.body).toMatchObject({
    ok: true,
    run: { run: { status: "running" } },
  });
  const replay = await post(
    board.url,
    "ada",
    "answer",
    { id: "run-1", decisionId: "DEC-1" },
    "answer-1",
  );
  expect(replay.body).toEqual(first.body);
  const second = await post(
    board.url,
    "ada",
    "answer",
    { id: "run-1", decisionId: "DEC-1" },
    "answer-2",
  );
  expect(second.body).toMatchObject({ ok: false, error: "validation" });
  const stale = await post(
    board.url,
    "ada",
    "approve",
    { id: "run-1", hash: "old" },
    "stale",
  );
  expect(stale.body).toMatchObject({ ok: false, error: "stale_revision" });
  const seen = createSqliteStore(
    path.join(directory, ".karigar-local", "karigar.sqlite"),
  );
  expect(seen.read("run-1")).toMatchObject({
    run: { status: "running", answers: ["DEC-1"] },
  });
  seen.close();
});

async function post(
  url: string,
  actor: string,
  name: string,
  body: unknown,
  key: string,
): Promise<{ status: number; body: Record<string, any> }> {
  const response = await fetch(`${url}/commands/${name}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-karigar-actor": actor,
      "idempotency-key": key,
    },
    body: JSON.stringify(body),
  });
  return {
    status: response.status,
    body: (await response.json()) as Record<string, any>,
  };
}

async function get(
  url: string,
  actor: string,
  pathname: string,
): Promise<{ status: number; body: Record<string, any> }> {
  const response = await fetch(`${url}${pathname}`, {
    headers: { "x-karigar-actor": actor },
  });
  return {
    status: response.status,
    body: (await response.json()) as Record<string, any>,
  };
}
