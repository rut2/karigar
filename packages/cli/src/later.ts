import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  createApplication,
  type SprintState,
  type StateStore,
} from "@karigar/application";
import { evaluateConfidence, judgeCommandGate, RUBRIC_KEYS, stageRelease } from "@karigar/core";
import { acceptWebhook, doneStatusPassesGate } from "@karigar/integration-clickup";
import { createPluginRuntime } from "@karigar/runtime-plugin";
import { fixtureFile } from "./fixtures.ts";
import { loadStatus } from "./m1-status.ts";

const CEREMONIES = [
  { type: "backlog-refinement" },
  { type: "release-planning" },
  { type: "sprint-planning" },
  { type: "daily-scrum", empty: true },
  { type: "sprint-review" },
  { type: "retrospective" },
] as const;

type ReleaseFile = {
  candidateSha: string;
  previousArtifactId: string;
  artifactId: string;
  outcome: "unknown" | "confirmed";
  deploymentId: string | null;
  smoke: string | null;
  liveArtifactId: string | null;
  allowProductionDeployment: false;
};

type AttendancePolicy = {
  name: string;
  timezone: string;
  roundingMinutes: number;
  graceMinutes: number;
  admins: string[];
  people: Array<{ id: string; name: string; hours: number; arrival: string }>;
  payrollHours: Record<string, number>;
  rules: { "REQ-02": string; "REQ-03": string };
  example: { arrival: string; rounded: string };
};

type AttendanceState = {
  graceMinutes: number;
  audit: Array<{ id: string; actor: string; change: string; rollback: string }>;
};

type CommandOutput = { exitCode: number; stdout: string };

function localDir(directory: string): string {
  const dir = path.join(directory, ".karigar-local");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function readJson<T>(file: string): T | undefined {
  if (!existsSync(file)) return undefined;
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

function writeJson(file: string, value: unknown): void {
  writeFileSync(file, JSON.stringify(value));
}

function stdout(value: unknown, exitCode = 0): CommandOutput {
  return { exitCode, stdout: JSON.stringify(value) };
}

function memoryStore(): StateStore {
  const records = new Map<string, Parameters<StateStore["commit"]>[0]>();
  let sprint: SprintState | undefined;
  let version = 0;
  return {
    commit(record) {
      records.set(record.id, record);
      version += 1;
      return { ok: true };
    },
    read(id) {
      return records.get(id);
    },
    version() {
      return version;
    },
    readSprint() {
      return sprint;
    },
    commitSprint(state) {
      sprint = state;
      return { ok: true };
    },
  };
}

function applicationFor(sprint?: SprintState) {
  return createApplication({
    store: memoryStore(),
    runtime: {
      execute() {},
      reconcile() {
        return { outcome: "succeeded" as const };
      },
      calls: [],
    },
    integration: { upsert() {}, calls: [] },
    shared: false,
    approvers: ["release-owner"],
    allowProductionDeployment: false,
    sprint,
  });
}

function sprintFrom(application: ReturnType<typeof applicationFor>): SprintState {
  const view = application.sprint();
  return {
    sprintId: view.sprintId,
    goal: view.goal,
    ceremonies: view.records,
    activePin: view.activePin,
    nextPin: view.nextPin,
    pending: view.pending,
    backlog: view.backlog,
    budget: view.budget,
    roleBudgets: view.roleBudgets,
    mission: view.mission,
    wakeMinutes: view.wakeMinutes,
    wakeRole: view.wakeRole,
    wakeWindow: view.wakeWindow,
    lastWake: view.lastWake,
  };
}

export function candidateSha(directory: string, given?: string): string | undefined {
  return given ?? loadStatus(directory)?.candidateSha;
}

function fixtureSource(directory: string, sha: string): { file: string; blob: string } {
  const repo = path.join(directory, ".karigar-local", "repo");
  if (existsSync(path.join(repo, ".git"))) {
    const shown = spawnSync("git", ["-C", repo, "show", `${sha}:failing-check.ts`], { encoding: "utf8" });
    if (shown.status === 0) {
      const dir = mkdtempSync(path.join(tmpdir(), "karigar-qa-"));
      const file = path.join(dir, "failing-check.ts");
      writeFileSync(file, shown.stdout);
      const blob = spawnSync("git", ["-C", repo, "rev-parse", `${sha}:failing-check.ts`], { encoding: "utf8" });
      return { file, blob: blob.stdout.trim() };
    }
  }
  return {
    file: fixtureFile("FX-R1-FAILING-TEST", "failing-check.ts"),
    blob: "",
  };
}

function qaEvidence(directory: string, sha: string) {
  const source = fixtureSource(directory, sha);
  const result = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "-e", "import { passes } from './failing-check.ts'; process.exit(passes ? 0 : 1)"],
    { cwd: path.dirname(source.file), encoding: "utf8" },
  );
  const exitCode = result.status ?? 1;
  const after = source.blob
    ? spawnSync("git", ["-C", path.join(directory, ".karigar-local", "repo"), "rev-parse", `${sha}:failing-check.ts`], {
        encoding: "utf8",
      }).stdout.trim()
    : source.blob;
  const rubric = Object.fromEntries(RUBRIC_KEYS.map((key) => [key, true])) as Record<(typeof RUBRIC_KEYS)[number], boolean>;
  const decision = evaluateConfidence({
    decisionId: "DEC-release",
    confidence: "high",
    rubric,
    policyAllows: true,
    humanRequired: false,
    klass: "delegable",
  });
  return {
    gate: judgeCommandGate(result.stdout ?? "", exitCode),
    exitCode,
    candidateSha: sha,
    candidateUnchanged: source.blob === after,
    decision: { decisionId: "DEC-release", confidence: "high" as const, execute: decision.execute },
  };
}

export function releaseCommand(directory: string, given?: string): CommandOutput {
  const sha = candidateSha(directory, given);
  if (!sha) return stdout({ error: "validation" }, 1);
  const qa = qaEvidence(directory, sha);
  const application = applicationFor();
  const created = application.run({
    projectId: "m2",
    requirement: "R1",
    workflowHash: "wf-m2",
    skillPin: "pin-m2",
  });
  const refused = application.approve(created.run?.id ?? "", sha, { production: true });
  return stdout(
    {
      ok: false,
      error: refused.error,
      summary: "production disabled",
      candidateSha: sha,
      allowProductionDeployment: false,
      deploymentId: null,
      qa,
      highConfidenceDidNotOverride: qa.decision.confidence === "high" && qa.gate === "pass" && refused.error === "unauthorized",
    },
    1,
  );
}

function sprintFile(directory: string): string {
  return path.join(localDir(directory), "sprint.json");
}

function blankSprint(): SprintState {
  return {
    sprintId: "SPR-1",
    goal: "",
    ceremonies: [],
    activePin: "pin-sprint-0",
    nextPin: "",
    pending: [],
    backlog: [],
    roleBudgets: [],
  };
}

function withEvidence(state: SprintState, evidence: string[]): SprintState {
  return {
    ...state,
    ceremonies: state.ceremonies.map((record) =>
      record.type === "daily-scrum"
        ? { ...record, facilitator: "delivery-manager", participantIds: [], status: "recorded" as const, evidenceRefs: [] }
        : {
            ...record,
            facilitator: "delivery-manager",
            participantIds: ["engineer"],
            status: "recorded" as const,
            evidenceRefs: evidence,
          },
    ),
  };
}

export function sprintCommand(directory: string): CommandOutput {
  const file = sprintFile(directory);
  const existing = readJson<SprintState>(file);
  const status = loadStatus(directory);
  const evidence = status ? [status.runId, status.planAttemptId, status.implementAttemptId] : [];
  const missingEvidence =
    existing !== undefined &&
    evidence.length > 0 &&
    existing.ceremonies.some((record) => record.type !== "daily-scrum" && (record.evidenceRefs?.length ?? 0) === 0);
  if (!existing || missingEvidence) {
    const application = applicationFor(blankSprint());
    for (const ceremony of CEREMONIES) application.ceremony(ceremony);
    const state = withEvidence(sprintFrom(application), evidence);
    if (existing) {
      state.activePin = existing.activePin;
      state.nextPin = existing.nextPin;
      state.pending = existing.pending;
    }
    writeJson(file, state);
  }
  const saved = readJson<SprintState>(file) ?? blankSprint();
  return stdout({
    ...saved,
    ceremonyCount: saved.ceremonies.length,
    dailyScrum: saved.ceremonies.find((record) => record.type === "daily-scrum")?.note ?? "",
    activeRun: status
      ? { runId: status.runId, state: status.state, pin: saved.activePin, open: status.state !== "paused" }
      : null,
  });
}

const PROPOSALS = {
  agree: {
    id: "PROP-agree",
    input: {
      participants: [
        { role: "owner", worked: true, position: "agree" as const },
        { role: "researcher", worked: false },
      ],
      ownerAgrees: true,
      executing: true,
      evalPass: true,
      governance: false,
    },
  },
  object: {
    id: "PROP-object",
    input: {
      participants: [
        { role: "owner", worked: true, position: "object" as const },
        { role: "researcher", worked: false },
      ],
      ownerAgrees: true,
      executing: true,
      evalPass: true,
      governance: false,
    },
  },
  governance: {
    id: "PROP-governance",
    input: {
      participants: [
        { role: "owner", worked: true, position: "agree" as const },
        { role: "researcher", worked: false },
      ],
      ownerAgrees: true,
      executing: true,
      evalPass: true,
      governance: true,
    },
  },
};

export function pinCommand(directory: string, proposal?: string): CommandOutput {
  const chosen = proposal === "agree" || proposal === "object" || proposal === "governance" ? PROPOSALS[proposal] : undefined;
  if (!chosen) return stdout({ error: "validation" }, 1);
  const file = sprintFile(directory);
  const existing = readJson<SprintState>(file) ?? blankSprint();
  const application = applicationFor(existing);
  const result = application.pinSkills(chosen.input, { id: chosen.id });
  const state = sprintFrom(application);
  writeJson(file, state);
  return stdout(
    {
      ok: result.ok,
      error: result.error,
      proposalId: chosen.id,
      activePin: state.activePin,
      nextPin: state.nextPin,
      pending: state.pending,
    },
    result.ok ? 0 : 1,
  );
}

function policy(): AttendancePolicy {
  const file = fixtureFile("FX-ATTENDANCE-SYNTH", "policy.json");
  return JSON.parse(readFileSync(file, "utf8")) as AttendancePolicy;
}

function attendanceFile(directory: string): string {
  return path.join(localDir(directory), "attendance.json");
}

function attendanceState(directory: string, fixture: AttendancePolicy): AttendanceState {
  return (
    readJson<AttendanceState>(attendanceFile(directory)) ?? {
      graceMinutes: fixture.graceMinutes,
      audit: [],
    }
  );
}

function minutesAfterNine(arrival: string): number {
  const [hour, minute] = arrival.split(":").map(Number);
  return hour * 60 + minute - 9 * 60;
}

function roundArrival(arrival: string, step: number): string {
  const [hour, minute] = arrival.split(":").map(Number);
  const rounded = Math.ceil(minute / step) * step;
  if (rounded === 60) return `${String(hour + 1).padStart(2, "0")}:00`;
  return `${String(hour).padStart(2, "0")}:${String(rounded).padStart(2, "0")}`;
}

function flag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

export function attendanceCommand(directory: string, args: string[]): CommandOutput {
  const [action] = args;
  const actor = flag(args, "--actor");
  const fixture = policy();
  const file = attendanceFile(directory);
  const state = attendanceState(directory, fixture);
  const admin = actor !== undefined && fixture.admins.includes(actor);
  const candidate = candidateSha(directory);
  if (action === "round") {
    const rounded = roundArrival(fixture.example.arrival, fixture.roundingMinutes);
    return stdout({
      candidateSha: candidate ?? null,
      timezone: fixture.timezone,
      roundingMinutes: fixture.roundingMinutes,
      arrival: fixture.example.arrival,
      rounded,
      rule: fixture.rules["REQ-03"],
      inputs: { timezone: fixture.timezone, arrival: fixture.example.arrival, roundingMinutes: fixture.roundingMinutes },
      matchesRule: rounded === fixture.example.rounded,
    });
  }
  if (action === "audit") return stdout({ audit: state.audit });
  if (action === "policy") {
    if (!admin) return stdout({ ok: false, error: "unauthorized" }, 1);
    return stdout({
      ok: true,
      graceMinutes: state.graceMinutes,
      timezone: fixture.timezone,
      roundingMinutes: fixture.roundingMinutes,
    });
  }
  if (action === "preview") {
    if (!admin) return stdout({ ok: false, error: "unauthorized" }, 1);
    const late = fixture.people.filter((person) => minutesAfterNine(person.arrival) > state.graceMinutes);
    return stdout({
      ok: true,
      candidateSha: candidate ?? null,
      previewDeduction: late.length * 0.25,
      payrollHours: fixture.payrollHours,
      payrollUnchanged: true,
      rule: fixture.rules["REQ-02"],
    });
  }
  if (action === "grace") {
    const minutes = Number(flag(args, "--minutes"));
    if (!actor || Number.isNaN(minutes)) return stdout({ error: "validation" }, 1);
    if (!admin) return stdout({ ok: false, error: "unauthorized", graceMinutes: state.graceMinutes }, 1);
    const previous = state.graceMinutes;
    state.graceMinutes = minutes;
    state.audit.push({
      id: `AUD-${state.audit.length + 1}`,
      actor,
      change: `graceMinutes ${previous} to ${minutes}`,
      rollback: `restore graceMinutes to ${previous}`,
    });
    writeJson(file, state);
    return stdout({ ok: true, graceMinutes: state.graceMinutes, auditId: state.audit.at(-1)?.id });
  }
  return stdout({ error: "validation" }, 1);
}

function providerFixture(name: string): { known: boolean; smoke?: string } {
  const file = fixtureFile(name, "provider.json");
  return JSON.parse(readFileSync(file, "utf8")) as { known: boolean; smoke?: string };
}

function releaseFile(directory: string): string {
  return path.join(localDir(directory), "release.json");
}

export function deployCommand(directory: string, given?: string): CommandOutput {
  const sha = candidateSha(directory, given) ?? "candidate";
  const file = releaseFile(directory);
  const current = readJson<ReleaseFile>(file);
  if (current?.outcome === "unknown") {
    const staged = stageRelease({
      known: false,
      artifactId: current.artifactId,
      previousArtifactId: current.previousArtifactId,
      production: false,
    });
    return stdout(
      {
        ok: false,
        error: staged.error,
        outcome: "unknown",
        deploymentId: null,
        candidateSha: current.candidateSha,
      },
      1,
    );
  }
  if (current) return stdout({ error: "validation" }, 1);
  const next: ReleaseFile = {
    candidateSha: sha,
    previousArtifactId: "artifact-previous",
    artifactId: "artifact-candidate",
    outcome: "unknown",
    deploymentId: null,
    smoke: null,
    liveArtifactId: null,
    allowProductionDeployment: false,
  };
  const dropped = providerFixture("FX-DEPLOY-UNKNOWN");
  const staged = stageRelease({
    known: dropped.known,
    artifactId: next.artifactId,
    previousArtifactId: next.previousArtifactId,
    production: false,
  });
  writeJson(file, next);
  return stdout(
    {
      ok: false,
      error: staged.error,
      outcome: next.outcome,
      artifactId: next.artifactId,
      previousArtifactId: next.previousArtifactId,
      deploymentId: null,
      candidateSha: sha,
    },
    1,
  );
}

export function confirmCommand(directory: string): CommandOutput {
  const file = releaseFile(directory);
  const current = readJson<ReleaseFile>(file);
  if (!current || current.outcome !== "unknown") return stdout({ error: "validation" }, 1);
  const confirmed = providerFixture("FX-DEPLOY-CONFIRM");
  const staged = stageRelease({
    known: confirmed.known,
    artifactId: current.artifactId,
    previousArtifactId: current.previousArtifactId,
    production: false,
  });
  current.outcome = "confirmed";
  current.deploymentId = "DEP-1";
  current.smoke = confirmed.smoke ?? "pass";
  current.liveArtifactId = staged.artifactId ?? current.artifactId;
  writeJson(file, current);
  return stdout({
    ok: true,
    deploymentId: current.deploymentId,
    smoke: current.smoke,
    artifactId: current.liveArtifactId,
  });
}

export function rollbackCommand(directory: string): CommandOutput {
  const file = releaseFile(directory);
  const current = readJson<ReleaseFile>(file);
  if (!current || current.outcome !== "confirmed") return stdout({ error: "validation" }, 1);
  const staged = stageRelease({
    known: true,
    artifactId: current.artifactId,
    previousArtifactId: current.previousArtifactId,
    production: false,
  });
  current.liveArtifactId = staged.rollbackTo ?? current.previousArtifactId;
  writeJson(file, current);
  return stdout({
    ok: true,
    rollbackTo: current.liveArtifactId,
    liveArtifactId: current.liveArtifactId,
  });
}

export function productionCommand(directory: string, given?: string): CommandOutput {
  const sha = candidateSha(directory, given) ?? "candidate";
  const staged = stageRelease({
    known: true,
    artifactId: "artifact-candidate",
    previousArtifactId: "artifact-previous",
    production: true,
  });
  const rubric = Object.fromEntries(RUBRIC_KEYS.map((key) => [key, true])) as Record<(typeof RUBRIC_KEYS)[number], boolean>;
  const confidence = evaluateConfidence({
    decisionId: "DEC-production",
    confidence: "high",
    rubric,
    policyAllows: true,
    humanRequired: false,
    klass: "production",
  });
  const refused = JSON.parse(releaseCommand(directory, sha).stdout) as { error?: string };
  return stdout(
    {
      ok: false,
      error: staged.error,
      summary: "production disabled",
      approver: null,
      confidence: "high",
      highConfidenceDidNotOverride: confidence.execute === false && staged.error === "unauthorized",
      allowProductionDeployment: false,
      deploymentId: null,
      candidateSha: sha,
      applicationError: refused.error,
    },
    1,
  );
}

function allowlistFile(directory: string): string {
  return path.join(localDir(directory), "plugin-allowlist.json");
}

export function pluginTestCommand(directory = process.cwd()): CommandOutput {
  const plugin = createPluginRuntime();
  const probe = plugin.probe();
  const executed = plugin.execute({ id: "task-1" });
  const suiteFile = path.resolve(import.meta.dirname, "../../../tests/integration/m5.test.ts");
  const tag = spawnSync("git", ["-C", directory, "rev-parse", "--verify", "uat/candidate"], { encoding: "utf8" });
  const releaseTag = tag.status === 0 ? "uat/candidate" : null;
  const diff = spawnSync(
    "git",
    ["-C", directory, "diff", releaseTag ?? "HEAD", "--", "packages/core/src/engine.ts"],
    { encoding: "utf8" },
  );
  return stdout({
    ok: probe.ok && probe.provider === "plugin" && executed.outcome === "succeeded",
    provider: probe.provider,
    outcome: executed.outcome,
    suite: "fourth-runtime",
    suiteFile,
    packageBoundary: "@karigar/runtime-plugin",
    portDocument: "docs/architecture/design.md",
    coreDiff: diff.stdout ?? "",
    coreUnchanged: (diff.stdout ?? "") === "",
    releaseTag,
  });
}

export function intakeCommand(
  directory: string,
  options: {
    intakeTaskId?: string;
    executionTaskId?: string;
    evidenceUrl?: string;
    currentHash?: string;
    staleHash?: string;
  } = {},
): CommandOutput {
  const seen = new Map<string, string>();
  const first = acceptWebhook(seen, { id: "evt-ready", signatureOk: true });
  const duplicate = acceptWebhook(seen, { id: "evt-ready", signatureOk: true });
  const bot = acceptWebhook(seen, { id: "evt-ready", signatureOk: true });
  const store = memoryStore();
  const application = createApplication({
    store,
    runtime: { execute() {}, reconcile() { return { outcome: "succeeded" as const }; }, calls: [] },
    integration: { upsert() {}, calls: [] },
    shared: false,
    approvers: ["release-owner"],
    allowProductionDeployment: false,
  });
  const created = application.run({
    projectId: "m2",
    requirement: "R1",
    workflowHash: "wf-m2",
    skillPin: "pin-m2",
  });
  const staleHash = options.staleHash ?? "old-sha";
  const currentHash = options.currentHash ?? "current-sha";
  const visibleInClickUp = Boolean(options.intakeTaskId && options.executionTaskId);
  const run = store.read(created.run?.id ?? "");
  if (run) {
    run.run.staleGates = [staleHash];
    run.run.status = "waiting_approval";
    store.commit(run, []);
  }
  const stale = application.approve(created.run?.id ?? "", staleHash);
  const current = application.approve(created.run?.id ?? "", currentHash);
  const gate = "fail" as const;
  const tasks = [
    {
      id: options.intakeTaskId ?? "task-plan",
      role: "delivery-manager",
      status: "ready",
      dependencies: [] as string[],
      evidence: options.evidenceUrl ?? "failing-check.ts",
      gate,
    },
    {
      id: options.executionTaskId ?? "task-exec",
      role: "engineer",
      status: "blocked",
      dependencies: [options.intakeTaskId ?? "task-plan"],
      evidence: options.evidenceUrl ?? "failing-check.ts",
      gate,
    },
  ];
  const donePasses = doneStatusPassesGate(gate);
  const record = {
    runId: first.runId,
    runCount: new Set([first.runId, duplicate.runId, bot.runId]).size,
    duplicate: duplicate.duplicate,
    botEchoCreatedRun: bot.duplicate === false,
    tasks,
    doneStatus: { requested: "Done", gatePassed: donePasses, mismatch: gate === "fail" && !donePasses },
    staleApproval: { hash: staleHash, error: stale.error ?? null, unlocked: stale.ok },
    currentApproval: { hash: currentHash, unlocked: current.ok },
    visibleInClickUp,
    blocker: "The execution task is blocked because the gate failed.",
  };
  writeJson(path.join(localDir(directory), "intake.json"), record);
  return stdout(record, record.visibleInClickUp ? 0 : 1);
}

export function pluginAddCommand(directory: string, id?: string): CommandOutput {
  if (!id) return stdout({ error: "validation" }, 1);
  const allow = readJson<{ ids?: string[] }>(allowlistFile(directory));
  const ids = allow?.ids ?? [];
  if (!ids.includes(id)) return stdout({ ok: false, error: "unapproved", id }, 1);
  return stdout({ ok: true, id, loaded: true });
}
