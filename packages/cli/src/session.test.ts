import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initialRun } from "@karigar/core";
import { createSqliteStore } from "@karigar/storage-sqlite";
import { afterEach, expect, it } from "vitest";
import { initProject } from "./init.ts";
import { run } from "./main.ts";
import { preloadSessionTickets, sessionStoreFile } from "./session-host.ts";
import {
  runSession,
  type RunView,
  type SessionApp,
  type SessionIO,
  type SessionProbe,
} from "./session.ts";

const readyProbes: SessionProbe[] = [
  { id: "node", ok: true },
  { id: "git", ok: true },
  { id: "codex", ok: true },
  { id: "cursor", ok: true },
  { id: "claude-code", ok: true },
];

function blankRun(patch: Partial<RunView> = {}): RunView {
  return {
    id: "run-1",
    status: "completed",
    acceptedLlmKeys: [],
    gatesPassed: [],
    unknownKeys: [],
    ...patch,
  };
}

function harness(answers: string[], patch: Partial<SessionIO> = {}) {
  const calls: string[] = [];
  const handles: { clickup: string; github: string }[] = [];
  const order: string[] = [];
  let goal = "";
  let active: RunView | undefined;
  let hideGoal = false;
  const executes: string[] = [];
  const app: SessionApp & { calls: string[]; executes: string[] } = {
    calls,
    executes,
    previewInit() {
      calls.push("previewInit");
    },
    ceremony(input) {
      calls.push("ceremony");
      if (!hideGoal) goal = input.goal ?? "";
      return { ok: true };
    },
    sprint() {
      calls.push("sprint");
      return { goal, ceremonies: goal ? ["CER-1"] : [], skillPin: "pin-1" };
    },
    previewRun() {
      calls.push("previewRun");
    },
    run(input) {
      calls.push("run");
      expect(input.workflowId).toBe("feature");
      expect(input.skillPin).toBe("pin-1");
      active = blankRun();
      return { ok: true, runId: "run-1" };
    },
    active() {
      return active;
    },
    status(id) {
      return active?.id === id ? active : undefined;
    },
    graph() {
      calls.push("graph");
      return { stages: [] };
    },
    decisions() {
      calls.push("decisions");
      return [];
    },
    evidence() {
      calls.push("evidence");
      return { pullRequestUrl: active?.pullRequestUrl };
    },
    skillsPending() {
      return [];
    },
    pause(id) {
      calls.push("pause");
      if (active?.id === id) active = { ...active, status: "paused" };
      return { ok: true };
    },
    resume(id) {
      calls.push("resume");
      if (active?.id === id) active = { ...active, status: "running" };
      return { ok: true };
    },
    cancel(id) {
      calls.push("cancel");
      if (active?.id === id) active = { ...active, status: "canceled" };
      return { ok: true };
    },
    retry(id) {
      calls.push("retry");
      if (active?.id === id) active = { ...active, status: "completed", unknownKeys: [] };
      return { ok: true };
    },
    answer(id, decisionId) {
      calls.push(`answer:${id}:${decisionId}`);
      if (active) active = { ...active, status: "completed" };
      return { ok: true };
    },
    approve(id, hash) {
      calls.push(`approve:${id}:${hash}`);
      if (active) active = { ...active, status: "completed" };
      return { ok: true };
    },
    reject(id) {
      calls.push(`reject:${id}`);
      if (active) active = { ...active, status: "completed" };
      return { ok: true };
    },
    pinSkills(id) {
      calls.push(`pin:${id}`);
      return { ok: false, error: "low_confidence" };
    },
  };
  const io: SessionIO = {
    tty: true,
    ask(prompt) {
      const next = answers.shift();
      if (next === undefined) throw new Error(`no answer for ${prompt}`);
      return next;
    },
    write() {},
    actor: () => "ada",
    probes: () => readyProbes,
    packPresent: () => false,
    initProject() {
      order.push("init");
      return { wrote: [".karigar/pack.yaml"] };
    },
    validatePack: () => ({ ok: true, sentence: "Pack checks out." }),
    readTickets() {
      order.push("tickets");
      return { ok: false };
    },
    saveHandles(next) {
      handles.push(next);
    },
    ...patch,
  };
  return {
    app,
    io,
    calls,
    handles,
    order,
    executes,
    answers,
    hideGoal(value: boolean) {
      hideGoal = value;
    },
    setActive(next: RunView | undefined) {
      active = next;
    },
    run(extra?: Partial<SessionIO>) {
      return runSession({ ...io, ...extra }, app);
    },
  };
}

const setupYes = ["2", "2", "1"];

it("opens the board once the pack exists", () => {
  const box = harness(["stop"]);
  let calls = 0;
  const result = box.run({
    packPresent: () => true,
    openBoard: () => {
      calls += 1;
      return "The board is open at http://127.0.0.1:4317.";
    },
  });
  expect(calls).toBe(1);
  expect(result.stdout).toContain("The board is open at http://127.0.0.1:4317.");
  expect(result.stdout).toContain("What should we build?");
});

it("[HOST-CLI-SESSION-NOTTY] prints one sentence and does not prompt", () => {
  const box = harness([]);
  const result = box.run({ tty: false });
  expect(result.exitCode).toBe(1);
  expect(result.stdout).toBe("Run karigar in a terminal.");
  expect(box.calls).toEqual([]);
  expect(box.order).toEqual([]);
});

it("[HOST-CLI-SESSION-SETUP-DRY] writes the pack only after yes", () => {
  const refused = harness(["2", "2", "2"]);
  const no = refused.run();
  expect(no.exitCode).toBe(0);
  expect(no.stdout).toContain("Nothing is saved yet.");
  expect(refused.order).toEqual([]);
  expect(refused.calls).toEqual(["previewInit"]);

  const connected = harness(["1", "CLICKUP_TOKEN", "2", "1", "stop"]);
  const yes = connected.run();
  expect(yes.stdout).toContain("What should we build?");
  expect(yes.stdout).toContain("Pack checks out.");
  expect(connected.order).toEqual(["init", "tickets"]);
  expect(connected.handles).toEqual([{ clickup: "CLICKUP_TOKEN", github: "skipped" }]);

  const skipped = harness(["2", "2", "1", "stop"]);
  const skip = skipped.run();
  expect(skip.stdout).toContain("What should we build?");
  expect(skipped.handles).toEqual([{ clickup: "skipped", github: "skipped" }]);
  expect(skipped.order[0]).toBe("init");
});

it("[HOST-CLI-SESSION-CEREMONY-BEFORE-RUN] starts one run only after the sprint goal returns", () => {
  const box = harness([...setupYes, "Fix the login", "1", "1", "1", "1"]);
  const started = box.run();
  expect(started.stdout).toContain("Sprint started. Goal: Fix the login");
  expect(started.stdout).toContain("This run is complete. Run karigar again for another ticket.");
  const ceremonyAt = box.calls.indexOf("ceremony");
  const sprintAt = box.calls.indexOf("sprint");
  const runAt = box.calls.indexOf("run");
  expect(ceremonyAt).toBeGreaterThanOrEqual(0);
  expect(sprintAt).toBeGreaterThan(ceremonyAt);
  expect(runAt).toBeGreaterThan(sprintAt);
  expect(box.calls.filter((call) => call === "run")).toHaveLength(1);

  const again = box.run({ packPresent: () => true });
  expect(again.stdout).toContain("This run is complete. Run karigar again for another ticket.");
  expect(box.calls.filter((call) => call === "run")).toHaveLength(1);

  box.setActive(blankRun({ status: "failed" }));
  box.answers.push("1");
  box.run({ packPresent: () => true });
  expect(box.calls).toContain("retry");
  expect(box.calls.filter((call) => call === "run")).toHaveLength(1);
});

it("refuses run when the sprint query drops the goal", () => {
  const box = harness([...setupYes, "Fix the login", "1", "1", "1"]);
  box.hideGoal(true);
  const result = box.run();
  expect(result.exitCode).toBe(1);
  expect(result.stdout).toContain("Sprint did not record a goal. I will not start the work.");
  expect(box.calls).not.toContain("run");
  expect(box.calls).not.toContain("previewRun");
});

it("[HOST-CLI-SESSION-NO-DEPLOY] does not ask to deploy or merge", () => {
  const box = harness([...setupYes, "Fix the login", "1", "1", "1", "1"]);
  box.app.run = (input) => {
    box.calls.push("run");
    expect(input.workflowId).toBe("feature");
    box.setActive(
      blankRun({
        acceptedLlmKeys: ["devops", "release", "pull-request"],
        pullRequestUrl: "https://example.test/pr/1",
      }),
    );
    return { ok: true, runId: "run-1" };
  };
  const result = box.run();
  expect(result.stdout).toContain("Production was not deployed.");
  expect(result.stdout).toContain("https://example.test/pr/1");
  expect(result.stdout).toContain("stays unmerged");
  expect(result.stdout).not.toContain("Deploy to production");
  expect(box.calls.some((call) => call.startsWith("approve"))).toBe(false);
});

it("[HOST-CLI-SESSION-NO-STDIN] does not execute a runtime task", () => {
  const box = harness([...setupYes, "Fix the login", "1", "1", "1", "1"]);
  const result = box.run();
  expect(result.exitCode).toBe(0);
  expect(box.executes).toEqual([]);
});

it("[HOST-CLI-SESSION-UNKNOWN] treats unknown evidence as not a pass", () => {
  const box = harness([...setupYes, "Fix the login", "1", "1", "1", "1", "1"]);
  box.app.run = () => {
    box.calls.push("run");
    box.setActive(blankRun({ status: "blocked", unknownKeys: ["build"] }));
    return { ok: true, runId: "run-1" };
  };
  const result = box.run();
  expect(result.stdout).toContain("The evidence is unknown. That is not a pass.");
  expect(result.stdout).not.toContain("marked pass");
  expect(box.calls).toContain("retry");
  expect(box.calls.filter((call) => call === "run")).toHaveLength(1);
});

it("[HOST-CLI-SESSION-WAIT] submits the decision id from status", () => {
  const box = harness([...setupYes, "Fix the login", "1", "1", "1", "1", "Ship it"]);
  box.app.run = () => {
    box.calls.push("run");
    box.setActive(blankRun({ status: "waiting_human", decisionId: "DEC-secret", hash: "abc" }));
    return { ok: true, runId: "run-1" };
  };
  const result = box.run();
  expect(result.stdout).not.toContain("DEC-secret");
  expect(box.calls).toContain("answer:run-1:DEC-secret");
});

it("[HOST-CLI-SESSION-STOP] pauses only an existing run", () => {
  const early = harness(["stop"]);
  const stopped = early.run();
  expect(stopped.exitCode).toBe(0);
  expect(early.calls).not.toContain("pause");

  const later = harness([...setupYes, "Fix the login", "1", "1", "1", "1", "stop"]);
  later.app.run = () => {
    later.calls.push("run");
    later.setActive(blankRun({ status: "running" }));
    return { ok: true, runId: "run-1" };
  };
  const paused = later.run();
  expect(paused.exitCode).toBe(0);
  expect(later.calls.filter((call) => call === "pause")).toEqual(["pause"]);
});

it("asks for a ticket number and falls back when the list fails", () => {
  const listed = harness([...setupYes, "1", "1", "1", "2"]);
  listed.io.readTickets = () => ({
    ok: true,
    tickets: [{ n: 1, name: "Login", body: "Fix the login form\nKeep the copy short." }],
  });
  const shown = listed.run();
  expect(shown.stdout).toContain("1. Login");
  expect(shown.stdout).toContain("Fix the login form");
  expect(listed.calls).not.toContain("ceremony");

  const broken = harness([...setupYes, "stop"]);
  broken.io.readTickets = () => {
    throw new Error("network down");
  };
  const fell = broken.run();
  expect(fell.stdout).toContain("What should we build?");
  expect(fell.exitCode).toBe(0);
});

it("continues or cancels a paused run without a second run", () => {
  const box = harness(["1", "stop"]);
  box.setActive(blankRun({ status: "paused" }));
  const continued = box.run({ packPresent: () => true });
  expect(box.calls[0]).toBe("resume");
  expect(box.calls).toContain("pause");
  expect(continued.exitCode).toBe(0);
  expect(box.calls).not.toContain("run");

  const cancel = harness(["2"]);
  cancel.setActive(blankRun({ status: "waiting_approval", hash: "abc" }));
  cancel.run({ packPresent: () => true });
  expect(cancel.calls).toContain("cancel");
  expect(cancel.calls).not.toContain("run");
});

it("repeats an engine refusal and skips a command when the actor is missing", () => {
  const refused = harness([...setupYes, "Fix the login", "1", "1", "1", "1", "1"]);
  refused.app.run = () => {
    refused.calls.push("run");
    refused.setActive(blankRun({ status: "waiting_approval", hash: "abc" }));
    return { ok: true, runId: "run-1" };
  };
  refused.app.approve = () => ({ ok: false, error: "unauthorized" });
  const result = refused.run();
  expect(result.stdout).toContain("unauthorized");
  expect(result.stdout).not.toContain("Deploy to production");

  const missing = harness([...setupYes, "Fix the login", "1", "1", "1", "1"]);
  missing.app.run = () => {
    missing.calls.push("run");
    missing.setActive(blankRun({ status: "waiting_human", decisionId: "DEC-1" }));
    return { ok: true, runId: "run-1" };
  };
  const blocked = missing.run({ actor: () => "" });
  expect(blocked.stdout).toContain("missing_actor");
  expect(missing.calls.some((call) => call.startsWith("answer"))).toBe(false);
});

const directories: string[] = [];

function workspace(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-session-"));
  directories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

const hostProbes: SessionProbe[] = [
  { id: "node", ok: true },
  { id: "git", ok: true },
  { id: "codex", ok: true },
  { id: "cursor", ok: true },
  { id: "claude-code", ok: true },
];

function answersOf(answers: string[]) {
  return () => {
    const next = answers.shift();
    if (next === undefined) throw new Error("no answer");
    return next;
  };
}

it("keeps an empty non-tty invocation from writing", () => {
  const directory = workspace();
  let opened = 0;
  const result = run([], directory, {
    tty: false,
    probes: hostProbes,
    openBoard: () => {
      opened += 1;
      return "The board is open at http://127.0.0.1:4317.";
    },
  });
  expect(opened).toBe(0);
  expect(result.exitCode).toBe(1);
  expect(result.stdout).toBe("Run karigar in a terminal.");
  expect(existsSync(path.join(directory, ".karigar"))).toBe(false);
  expect(existsSync(path.join(directory, ".karigar-local"))).toBe(false);
});

it("keeps doctor json and a dry-run onboard", () => {
  const directory = workspace();
  const doctor = run(["doctor"], directory);
  expect(doctor.stdout.trim().startsWith("{")).toBe(true);
  const onboard = run(["onboard", "setup", "--dry-run", "--skip-clickup", "--skip-github"], directory);
  expect(onboard.stdout).toContain("Dry run. Nothing was written.");
  expect(readdirSync(directory)).toEqual([]);
});

it("records one sprint goal and does not start a second run", () => {
  const directory = workspace();
  let built = "";
  const first = run([], directory, {
    tty: true,
    probes: hostProbes,
    actor: "ada",
    ask: answersOf(["2", "2", "1", "Fix the login", "1", "1", "1", "1", "2"]),
    roster(_directory, requirement) {
      built = requirement;
      return { exitCode: 0, stdout: "" };
    },
  });
  expect(built).toBe("Fix the login");
  expect(first.stdout).toContain("Sprint started. Goal: Fix the login");
  expect(first.stdout).toContain("Nothing is saved yet.");
  const connectors = readFileSync(path.join(directory, ".karigar", "connectors.json"), "utf8");
  expect(connectors).toContain("skipped");
  expect(connectors).not.toContain("CLICKUP_TOKEN");
  const store = createSqliteStore(sessionStoreFile(directory));
  expect(store.readSprint()).toMatchObject({ goal: "Fix the login" });
  expect(store.version()).toBe(1);
  expect(store.read("sprint")).toBeUndefined();
  store.close();
  run([], directory, { tty: true, probes: hostProbes, actor: "ada", ask: answersOf(["2"]) });
  const reopened = createSqliteStore(sessionStoreFile(directory));
  expect(reopened.version()).toBe(1);
  expect(reopened.read("run-2")).toBeUndefined();
  reopened.close();
});

it("repeats unauthorized when the actor is off the approver list", () => {
  const directory = workspace();
  initProject(directory);
  const seeded = createSqliteStore(sessionStoreFile(directory));
  seeded.commit(
    {
      id: "run-1",
      projectId: "local",
      run: initialRun({ status: "waiting_approval" }),
      requirement: "Fix the login",
      workflowHash: "feature",
      skillPin: "pin-1",
    },
    [],
  );
  seeded.close();
  const result = run([], directory, {
    tty: true,
    probes: hostProbes,
    actor: "ada",
    approvers: ["other"],
    ask: answersOf(["1", "1"]),
  });
  expect(result.stdout).toContain("unauthorized");
  expect(result.stdout).not.toContain("Deploy to production");
});

it("offers continue after stop on a created run", () => {
  const directory = workspace();
  initProject(directory);
  const seeded = createSqliteStore(sessionStoreFile(directory));
  seeded.commit(
    {
      id: "run-1",
      projectId: "local",
      run: initialRun({ status: "created" }),
      requirement: "Show a clearer login error",
      workflowHash: "feature",
      skillPin: "pin-1",
    },
    [],
  );
  seeded.close();
  const stopped = run([], directory, {
    tty: true,
    probes: hostProbes,
    actor: "ada",
    ask: answersOf(["2"]),
  });
  expect(stopped.exitCode).toBe(0);
  expect(stopped.stdout).toContain("The run is created.");
  const paused = createSqliteStore(sessionStoreFile(directory));
  expect(paused.read("run-1")).toMatchObject({ run: { status: "paused", resumeState: "created" } });
  paused.close();
  let sawCreatedAgain = false;
  const continued = run([], directory, {
    tty: true,
    probes: hostProbes,
    actor: "ada",
    ask(prompt) {
      if (prompt.includes("1. Continue")) return "1";
      if (sawCreatedAgain) return "2";
      const store = createSqliteStore(sessionStoreFile(directory));
      const status = (store.read("run-1") as { run?: { status?: string } } | undefined)?.run?.status;
      store.close();
      sawCreatedAgain = status === "created";
      return "2";
    },
  });
  expect(continued.stdout).toContain("1. Continue");
  expect(sawCreatedAgain).toBe(true);
  expect(continued.exitCode).toBe(0);
});

it("does not call ClickUp when the env handle is missing", async () => {
  const directory = workspace();
  let called = false;
  const fetchImpl = (() => {
    called = true;
    throw new Error("network");
  }) as typeof fetch;
  await expect(preloadSessionTickets(directory, fetchImpl)).resolves.toEqual({ ok: false });
  expect(called).toBe(false);
});

it("keeps session sentences out of the filesystem module", () => {
  const source = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "session.ts"), "utf8");
  expect(source).not.toContain("node:fs");
  expect(source).not.toContain("node:child_process");
});
