import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  createApplication,
  type SprintState,
  type StateStore,
} from "@karigar/application";
import { workflowSchema } from "@karigar/contracts";
import { compileWorkflow, type StageInput } from "@karigar/core";
import { runGate } from "@karigar/gate-command";
import { createLocalBroker } from "@karigar/integration-local";
import {
  createCursorRuntime,
  type CursorOutcome,
  type CursorTask,
} from "@karigar/runtime-cursor";
import {
  DEFAULT_ROLES,
  READ_ONLY_ROLES,
  ROLE_MISSIONS,
} from "@karigar/team-default";
import { skillFile, workflowFile } from "./pack-path.ts";
import { bindRequirement } from "./requirement.ts";

const CEREMONIES = [
  "backlog-refinement",
  "release-planning",
  "sprint-planning",
  "daily-scrum",
  "sprint-review",
  "retrospective",
] as const;

const READ_ONLY = new Set<string>(READ_ONLY_ROLES);

export type DevelopStatus = {
  runId: "develop";
  state: "running" | "waiting_human" | "completed" | "blocked";
  stageId: string | null;
  decisionId: string | null;
  question: string | null;
  completed: string[];
  participants: string[];
  candidateSha: string;
  pullRequestId: string;
  pullRequestUrl: string;
  pullRequestCount: number;
  gate: "pass" | "fail" | "blocked" | null;
  unknownStage: string | null;
  pausedStage: string | null;
  answers: { decisionId: string; revision: string }[];
};

type DevelopRuntime = {
  execute(task: CursorTask): CursorOutcome;
  reconcile(key: string): { outcome: "succeeded" | "failed" | "unknown" };
};

export type DevelopDeps = {
  runtime?: DevelopRuntime;
  gate?: (command: readonly string[]) => {
    status: "pass" | "fail" | "blocked";
  };
  worktree?: (directory: string, stageId: string) => string;
  sha?: (workspace: string) => string;
  interactive?: boolean;
  ask?: (prompt: string) => string | null;
};

function localDir(directory: string): string {
  const dir = path.join(directory, ".karigar-local");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function statusFile(directory: string): string {
  return path.join(localDir(directory), "develop.json");
}

function sprintFile(directory: string): string {
  return path.join(localDir(directory), "sprint.json");
}

export function loadDevelop(directory: string): DevelopStatus | undefined {
  const file = statusFile(directory);
  if (!existsSync(file)) return undefined;
  return JSON.parse(readFileSync(file, "utf8")) as DevelopStatus;
}

function saveDevelop(directory: string, status: DevelopStatus): void {
  writeFileSync(statusFile(directory), JSON.stringify(status));
}

function blankStatus(): DevelopStatus {
  return {
    runId: "develop",
    state: "running",
    stageId: null,
    decisionId: null,
    question: null,
    completed: [],
    participants: [],
    candidateSha: "",
    pullRequestId: "",
    pullRequestUrl: "",
    pullRequestCount: 0,
    gate: null,
    unknownStage: null,
    pausedStage: null,
    answers: [],
  };
}

function output(
  status: DevelopStatus,
  exitCode = 0,
): { exitCode: number; stdout: string } {
  return { exitCode, stdout: JSON.stringify(status) };
}

function packageWorkflow(): StageInput[] {
  const file = workflowFile(import.meta.dirname);
  const parsed = workflowSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  return parsed.stages;
}

function skillText(role: string): string {
  const file = skillFile(import.meta.dirname, role);
  if (existsSync(file)) return readFileSync(file, "utf8");
  return ROLE_MISSIONS[role as keyof typeof ROLE_MISSIONS] ?? role;
}

function defaultWorktree(directory: string, stageId: string): string {
  const target = path.join(localDir(directory), "worktrees", stageId);
  if (existsSync(path.join(target, ".git")) || existsSync(target))
    return target;
  mkdirSync(path.dirname(target), { recursive: true });
  const added = spawnSync(
    "git",
    ["-C", directory, "worktree", "add", "--detach", target, "HEAD"],
    {
      encoding: "utf8",
    },
  );
  if (added.status !== 0) return directory;
  return target;
}

function defaultSha(workspace: string): string {
  const result = spawnSync("git", ["-C", workspace, "rev-parse", "HEAD"], {
    encoding: "utf8",
  });
  return result.status === 0 ? result.stdout.trim() : "";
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

function nextStage(
  stages: StageInput[],
  completed: string[],
): StageInput | undefined {
  const done = new Set(completed);
  return stages.find(
    (stage) =>
      !done.has(stage.id) &&
      (stage.needs ?? []).every((need) => done.has(need)),
  );
}

function recordCeremonies(directory: string, status: DevelopStatus): void {
  const file = sprintFile(directory);
  const existing = existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")) as SprintState)
    : undefined;
  const participants = [...new Set(status.participants)];
  const ceremonies = CEREMONIES.map((type, index) => ({
    ceremonyId: `CER-${index + 1}`,
    type,
    note: type === "daily-scrum" ? "no new evidence" : type,
    facilitator: "delivery-manager",
    participantIds: type === "daily-scrum" ? [] : participants,
    status: "recorded" as const,
    evidenceRefs: type === "daily-scrum" ? [] : [status.runId],
  }));
  const state: SprintState = {
    sprintId: existing?.sprintId ?? "SPR-1",
    goal: existing?.goal ?? "",
    ceremonies,
    activePin: existing?.activePin ?? "pin-sprint-0",
    nextPin: existing?.nextPin ?? "",
    pending: existing?.pending ?? [],
    backlog: existing?.backlog ?? [],
    roleBudgets: existing?.roleBudgets ?? [],
  };
  writeFileSync(file, JSON.stringify(state));
}

function openPullRequest(
  directory: string,
  status: DevelopStatus,
  requirement: string,
): DevelopStatus {
  if (status.pullRequestId) return status;
  const broker = createLocalBroker(localDir(directory));
  const opened = broker.openPullRequest("develop", {
    requirementIds: [requirement.slice(0, 80)],
    candidateSha: status.candidateSha,
  });
  return {
    ...status,
    pullRequestId: opened.id,
    pullRequestUrl: opened.url,
    pullRequestCount: broker.list().length,
  };
}

export function answerDevelop(
  directory: string,
  decisionId: string | undefined,
  revision: string | undefined,
): { exitCode: number; stdout: string } {
  const status = loadDevelop(directory);
  if (!status || status.state !== "waiting_human" || !status.decisionId) {
    return { exitCode: 1, stdout: "validation: no run\n" };
  }
  if (!decisionId || !revision)
    return {
      exitCode: 1,
      stdout: "validation: missing decision or revision\n",
    };
  if (decisionId !== status.decisionId)
    return { exitCode: 1, stdout: "validation: no run\n" };
  if (revision !== status.candidateSha) {
    return {
      exitCode: 2,
      stdout: JSON.stringify({
        error: "stale_revision",
        candidateSha: status.candidateSha,
        runId: status.runId,
      }),
    };
  }
  if (status.answers.some((answer) => answer.decisionId === decisionId)) {
    return {
      exitCode: 1,
      stdout: JSON.stringify({ error: "validation", runId: status.runId }),
    };
  }
  const next: DevelopStatus = {
    ...status,
    state: "running",
    decisionId: null,
    question: null,
    pausedStage: null,
    completed:
      status.pausedStage && !status.completed.includes(status.pausedStage)
        ? [...status.completed, status.pausedStage]
        : status.completed,
    answers: [...status.answers, { decisionId, revision }],
  };
  saveDevelop(directory, next);
  return output(next);
}

function promptLines(parts: readonly string[]): string {
  return [...parts, "Stop ends this."].join("\n");
}

function stopped(value: string | null): boolean {
  return (value ?? "").trim().toLowerCase() === "stop";
}

function askRequirement(
  deps: DevelopDeps,
): { ok: true; text: string } | { ok: false; exitCode: number; stdout: string } {
  const ask = deps.ask;
  if (!deps.interactive || !ask) {
    return {
      ok: false,
      exitCode: 1,
      stdout:
        "validation: missing requirement\nCreate .karigar/requirement.md in this repository, then run the command again.\n",
    };
  }
  for (;;) {
    const text = ask(promptLines(["What should we build?"]));
    if (stopped(text) || text === null) return { ok: false, exitCode: 0, stdout: "Nothing was saved.\n" };
    const requirement = text.trim();
    if (!requirement) continue;
    for (;;) {
      const choice = ask(
        promptLines([`We will build: ${requirement}`, "1. Yes", "2. Change it", "3. No"]),
      );
      if (stopped(choice) || choice === null) return { ok: false, exitCode: 0, stdout: "Nothing was saved.\n" };
      const value = choice.trim();
      if (value === "1") return { ok: true, text: requirement };
      if (value === "2") break;
      if (value === "3") return { ok: false, exitCode: 0, stdout: "Nothing was saved.\n" };
    }
  }
}

function resolveHuman(
  directory: string,
  status: DevelopStatus,
  deps: DevelopDeps,
): "continue" | { exitCode: number; stdout: string } {
  if (!deps.interactive || !deps.ask) return output(status);
  const words = deps.ask(promptLines([status.question ?? "Tell me your answer."]));
  if (stopped(words) || words === null || !words.trim()) return output(status);
  const answered = answerDevelop(directory, status.decisionId ?? undefined, status.candidateSha);
  if (answered.exitCode !== 0) return answered;
  return "continue";
}

export function developProject(
  directory: string,
  deps: DevelopDeps = {},
): { exitCode: number; stdout: string } {
  const requirementPath = path.join(directory, ".karigar", "requirement.md");
  let requirement = "";
  if (existsSync(requirementPath)) requirement = readFileSync(requirementPath, "utf8");
  else {
    const collected = askRequirement(deps);
    if (!collected.ok) return { exitCode: collected.exitCode, stdout: collected.stdout };
    bindRequirement(directory, collected.text);
    requirement = collected.text;
  }
  let saved = loadDevelop(directory) ?? blankStatus();
  if (saved.state === "completed") return output(saved);
  if (saved.state === "waiting_human") {
    const resolved = resolveHuman(directory, saved, deps);
    if (resolved !== "continue") return resolved;
    saved = loadDevelop(directory) ?? saved;
  }

  const compiled = compileWorkflow(
    { id: "feature", stages: packageWorkflow() },
    { roles: [...DEFAULT_ROLES], allowedPermissions: [] },
  );
  if (!compiled.ok) return { exitCode: 1, stdout: "validation: workflow\n" };

  const runtime: DevelopRuntime =
    deps.runtime ??
    createCursorRuntime({
      workspace: directory,
    });
  const gate = deps.gate ?? ((command: readonly string[]) => runGate(command));
  const worktree = deps.worktree ?? defaultWorktree;
  const sha = deps.sha ?? defaultSha;
  const tasks = new Map<string, CursorTask>();
  const results = new Map<string, CursorOutcome>();
  const application = createApplication({
    store: memoryStore(),
    runtime: {
      calls: [],
      execute(key: string) {
        const task = tasks.get(key);
        if (!task) return;
        results.set(key, runtime.execute(task));
      },
      reconcile(key: string) {
        return runtime.reconcile(key);
      },
    },
    integration: { calls: [], upsert() {} },
    shared: false,
    approvers: [],
    allowProductionDeployment: false,
  });
  const created = application.run({
    projectId: "develop",
    requirement,
    workflowHash: "feature",
    skillPin: "team-default",
  });
  const runId = created.run?.id;
  if (!runId) return { exitCode: 1, stdout: "validation: workflow\n" };

  let status = saved;
  const stages = compiled.stages;

  if (status.unknownStage) {
    const reconciled = runtime.reconcile(status.unknownStage);
    if (reconciled.outcome === "unknown") {
      saveDevelop(directory, status);
      return output(status);
    }
    if (reconciled.outcome === "failed") {
      status = { ...status, state: "blocked", unknownStage: null };
      saveDevelop(directory, status);
      return output(status, 1);
    }
    const stage = stages.find((item) => item.id === status.unknownStage);
    status = {
      ...status,
      unknownStage: null,
      completed: [...status.completed, status.unknownStage],
      participants: stage?.role
        ? [...status.participants, stage.role]
        : status.participants,
    };
  }

  while (true) {
    const stage = nextStage(stages, status.completed);
    if (!stage) break;
    status = { ...status, stageId: stage.id, state: "running" };
    if (stage.kind === "llm") {
      const workspace = worktree(directory, stage.id);
      const candidateSha = sha(workspace) || status.candidateSha;
      const task: CursorTask = {
        id: stage.id,
        role: stage.role ?? "delivery-manager",
        workspace,
        readOnly: READ_ONLY.has(stage.role ?? ""),
        prompt: `${skillText(stage.role ?? "")}\n\nRequirement:\n${requirement}\n\nAccepted: ${status.completed.join(", ")}\nCandidate: ${candidateSha}\n\nEnd with a JSON object {"confidence":"high"} or {"confidence":"medium"}. Use high only when the requirement is unambiguous, the evidence is in the worktree, and the change stays inside this role.`,
      };
      tasks.set(stage.id, task);
      const dispatched = application.dispatch(runId, {
        key: stage.id,
        role: task.role,
        kind: "llm",
        cacheKey: stage.id,
      });
      if (!dispatched.ok) {
        status = { ...status, state: "blocked" };
        saveDevelop(directory, status);
        return output(status, 1);
      }
      const result = results.get(stage.id);
      if (!result || result.outcome === "unknown") {
        status = {
          ...status,
          state: "running",
          unknownStage: stage.id,
          candidateSha,
        };
        saveDevelop(directory, status);
        return output(status);
      }
      if (result.outcome !== "succeeded") {
        status = { ...status, state: "blocked", candidateSha };
        saveDevelop(directory, status);
        return output(status, 1);
      }
      if (result.confidence !== "high") {
        status = {
          ...status,
          state: "waiting_human",
          candidateSha,
          pausedStage: stage.id,
          decisionId: `DEC-${stage.id}`,
          question: `Confirm ${stage.role} before continuing.`,
        };
        saveDevelop(directory, status);
        const resolved = resolveHuman(directory, status, deps);
        if (resolved !== "continue") return resolved;
        status = loadDevelop(directory) ?? status;
        continue;
      }
      status = {
        ...status,
        candidateSha,
        completed: [...status.completed, stage.id],
        participants: [...status.participants, task.role],
      };
      continue;
    }
    if (stage.kind === "command") {
      const command = ["pnpm", "test"] as const;
      const result = gate(command);
      if (result.status !== "pass") {
        status = { ...status, state: "blocked", gate: result.status };
        saveDevelop(directory, status);
        return output(status, 1);
      }
      application.dispatch(runId, {
        key: stage.id,
        role: stage.role ?? "qa-automation",
        kind: "command",
      });
      status = {
        ...status,
        gate: "pass",
        completed: [...status.completed, stage.id],
        participants: stage.role
          ? [...status.participants, stage.role]
          : status.participants,
      };
      continue;
    }
    if (stage.kind === "human") {
      const answered = status.answers.some(
        (answer) => answer.decisionId === `DEC-${stage.id}`,
      );
      if (!answered) {
        status = {
          ...status,
          state: "waiting_human",
          pausedStage: stage.id,
          decisionId: `DEC-${stage.id}`,
          question: "A human decision is required before this run can finish.",
        };
        saveDevelop(directory, status);
        const resolved = resolveHuman(directory, status, deps);
        if (resolved !== "continue") return resolved;
        status = loadDevelop(directory) ?? status;
        continue;
      }
      status = { ...status, completed: [...status.completed, stage.id] };
      continue;
    }
    status = openPullRequest(directory, status, requirement);
    application.dispatch(runId, {
      key: stage.id,
      role: stage.role ?? "release-manager",
      kind: "integration",
    });
    status = {
      ...status,
      completed: [...status.completed, stage.id],
      participants: stage.role
        ? [...status.participants, stage.role]
        : status.participants,
    };
  }

  status = {
    ...status,
    state: "completed",
    stageId: null,
    decisionId: null,
    question: null,
    pausedStage: null,
  };
  recordCeremonies(directory, status);
  saveDevelop(directory, status);
  return output(status);
}
