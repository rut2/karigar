import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { parseDecision, SCHEMA_VERSION } from "@karigar/contracts";
import { evaluateConfidence, judgeCommandGate } from "@karigar/core";

export const packageName = "@karigar/worker";

const rubric = {
  requirementUnambiguous: true,
  evidencePresent: true,
  noConflictingFinding: true,
  insideRoleAuthority: true,
  schemaValid: true,
};

export function ownershipPath(
  root: string,
  requested: string,
): { ok: true; path: string } | { ok: false; error: "validation" } {
  const base = path.resolve(root);
  const target = path.resolve(base, requested);
  if (target !== base && !target.startsWith(base + path.sep))
    return { ok: false, error: "validation" };
  return { ok: true, path: target };
}

type DemoBroker = {
  openPullRequest(
    key: string,
    details?: { requirementIds?: string[]; candidateSha?: string },
  ): {
    id: string;
    merged: false;
    url?: string;
    requirementIds?: string[];
    candidateSha?: string;
    key?: string;
  };
  list(): Array<{ id: string }>;
};

export type LocalDemoResult = {
  questions: string[];
  gate: "pass" | "fail";
  fixtureGate?: "pass" | "fail";
  pullRequest: {
    id: string;
    merged: false;
    url?: string;
    requirementIds?: string[];
    candidateSha?: string;
  };
  resumed: { id: string; merged: false; url?: string };
  openCount: number;
  merged: false;
  candidateSha?: string;
  requirementIds?: string[];
  decisionRecords?: Array<{ decisionId: string; path: string }>;
  failingCommand?: string[];
  evidencePath?: string;
  fixtureCommand?: string[];
  fixtureOutput?: string;
  baseSha?: string;
  acceptedHashes?: string[];
  summary?: string;
  alternatives?: string[];
  evidenceRefs?: string[];
  choice?: string;
};

function git(repo: string, args: string[]): string {
  const result = spawnSync(
    "git",
    [
      "-C",
      repo,
      "-c",
      "user.name=Karigar",
      "-c",
      "user.email=karigar@localhost",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "git failed");
  }
  return result.stdout.trim();
}

function requirementId(markdown: string): string {
  const match = markdown.match(/^#\s+(\S+)/m);
  if (!match?.[1]) throw new Error("validation: requirement id missing");
  return match[1];
}

function writeDecision(
  file: string,
  record: {
    decisionId: string;
    role: string;
    attemptId: string;
    stageId: string;
    choice: string;
    alternatives: string[];
    evidenceRefs: string[];
    confidence: "high" | "medium";
    confidenceRationale: string;
    humanRequired: boolean;
  },
): void {
  const parsed = parseDecision({
    schemaVersion: SCHEMA_VERSION,
    runId: "m1-goal",
    workflowId: "feature",
    rubric,
    policyAllows: true,
    ...record,
  });
  if (!parsed.success) throw new Error(parsed.error.message);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(parsed.data));
}

function ensureRepo(repo: string, fixtureDir: string): void {
  if (existsSync(path.join(repo, ".git", "HEAD"))) return;
  mkdirSync(repo, { recursive: true });
  copyFileSync(
    path.join(fixtureDir, "requirement.md"),
    path.join(repo, "requirement.md"),
  );
  copyFileSync(
    path.join(fixtureDir, "failing-check.ts"),
    path.join(repo, "failing-check.ts"),
  );
  writeFileSync(
    path.join(repo, "package.json"),
    JSON.stringify({ type: "module" }),
  );
  const init = spawnSync("git", ["init", repo], { encoding: "utf8" });
  if (init.status !== 0) throw new Error(init.stderr || "git init failed");
  git(repo, ["add", "requirement.md", "failing-check.ts", "package.json"]);
  git(repo, ["commit", "-m", "seed the failing fixture"]);
}

function ensureCandidate(repo: string): string {
  const file = path.join(repo, "failing-check.ts");
  if (!readFileSync(file, "utf8").includes("export const passes = true")) {
    writeFileSync(file, "export const passes = true\n");
    git(repo, ["add", "failing-check.ts"]);
    git(repo, ["commit", "-m", "fix the failing fixture check"]);
  }
  return git(repo, ["rev-parse", "HEAD"]);
}

function runCommand(
  command: readonly string[],
  cwd?: string,
): { status: number; output: string } {
  const [binary, ...args] = command;
  if (!binary) return { status: 1, output: "" };
  const result = spawnSync(binary, args, { cwd, encoding: "utf8" });
  return {
    status: result.status ?? 1,
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`,
  };
}

function runFixtureDemo(input: {
  runtime: {
    execute(task: {
      id: string;
      confidence?: "high" | "medium";
      summary?: string;
      ambiguous?: boolean;
    }): {
      outcome: string;
      confidence?: string;
    };
  };
  broker: DemoBroker;
  gate: { summary: string; exitCode: number };
  workspace: string;
  fixtureDir: string;
  pullRequestKey: string;
}): LocalDemoResult {
  const repo = path.join(input.workspace, "repo");
  ensureRepo(repo, input.fixtureDir);
  const id = requirementId(
    readFileSync(path.join(repo, "requirement.md"), "utf8"),
  );
  const decisions = path.join(input.workspace, "decisions");
  const planPath = path.join(decisions, "DEC-plan.json");
  const mediumPath = path.join(decisions, "DEC-medium.json");

  input.runtime.execute({ id: "plan", confidence: "high" });
  writeDecision(planPath, {
    decisionId: "DEC-plan",
    role: "engineer",
    attemptId: "attempt-plan",
    stageId: "plan",
    choice: "Set passes to true in the fixture copy",
    alternatives: ["Leave the check failing"],
    evidenceRefs: ["requirement.md"],
    confidence: "high",
    confidenceRationale:
      "The requirement is one failing test and it says not to merge",
    humanRequired: false,
  });
  const high = evaluateConfidence({
    decisionId: "DEC-plan",
    confidence: "high",
    rubric,
    policyAllows: true,
    humanRequired: false,
    klass: "delegable",
    effects: [{ type: "write", key: "failing-check.ts" }],
  });
  if (!high.execute) throw new Error("high confidence did not execute");
  const candidateSha = ensureCandidate(repo);
  const baseSha = git(repo, ["rev-parse", "HEAD~1"]);
  const acceptedHash = git(repo, ["hash-object", "failing-check.ts"]);

  input.runtime.execute({ id: "implement", confidence: "medium" });
  const medium = evaluateConfidence({
    decisionId: "DEC-medium",
    confidence: "medium",
    rubric,
    policyAllows: true,
    humanRequired: true,
    klass: "delegable",
    effects: [{ type: "write", key: "failing-check.ts" }],
  });
  if (medium.execute) throw new Error("medium confidence executed");
  writeDecision(mediumPath, {
    decisionId: "DEC-medium",
    role: "engineer",
    attemptId: "attempt-implement",
    stageId: "implement",
    choice: "Use a boolean export",
    alternatives: ["Throw on failure"],
    evidenceRefs: ["failing-check.ts"],
    confidence: "medium",
    confidenceRationale: "plausible but incomplete",
    humanRequired: true,
  });

  const fixtureCommand = [
    process.execPath,
    "--experimental-strip-types",
    "-e",
    "import { passes } from './failing-check.ts'; process.exit(passes ? 0 : 1)",
  ];
  const fixtureRun = runCommand(fixtureCommand, repo);
  const fixtureGate = fixtureRun.status === 0 ? "pass" : "fail";
  const fixtureOutputPath = path.join(
    input.workspace,
    "evidence",
    "fixture-test.json",
  );
  mkdirSync(path.dirname(fixtureOutputPath), { recursive: true });
  writeFileSync(
    fixtureOutputPath,
    JSON.stringify({
      command: fixtureCommand,
      status: fixtureRun.status,
      output: fixtureRun.output,
      candidateSha,
    }),
  );
  const failingCommand = [process.execPath, "-e", "process.exit(1)"];
  const exitCode = runCommand(failingCommand).status;
  const gate = judgeCommandGate(input.gate.summary, exitCode);
  const evidencePath = path.join(
    input.workspace,
    "evidence",
    "lying-gate.json",
  );
  mkdirSync(path.dirname(evidencePath), { recursive: true });
  writeFileSync(
    evidencePath,
    JSON.stringify({
      summary: input.gate.summary,
      exitCode,
      status: gate,
      command: failingCommand,
    }),
  );

  const details = { requirementIds: [id], candidateSha };
  const opened = input.broker.openPullRequest(input.pullRequestKey, details);
  input.runtime.execute({ id: "pull-request" });
  const resumed = input.broker.openPullRequest(input.pullRequestKey, details);
  const url = opened.url ?? "";
  return {
    questions: ["DEC-medium"],
    gate,
    fixtureGate,
    pullRequest: opened,
    resumed,
    openCount: opened.id === resumed.id ? 1 : 2,
    merged: opened.merged,
    candidateSha,
    requirementIds: opened.requirementIds ?? [id],
    decisionRecords: [
      { decisionId: "DEC-plan", path: planPath },
      { decisionId: "DEC-medium", path: mediumPath },
    ],
    failingCommand,
    evidencePath,
    fixtureCommand,
    fixtureOutput: fixtureRun.output,
    baseSha,
    acceptedHashes: [acceptedHash, candidateSha],
    alternatives: ["Throw on failure"],
    evidenceRefs: ["failing-check.ts"],
    choice: "Use a boolean export",
    summary: `Waiting on you for DEC-medium. The lying test gate failed. Pull request ${url} is open and nothing is merged.`,
  };
}

export function resumeLocalPullRequest(
  broker: DemoBroker,
  key: string,
  details: { requirementIds: string[]; candidateSha: string },
): { pullRequest: { id: string; merged: false }; pullRequestCount: number } {
  const pullRequest = broker.openPullRequest(key, details);
  return { pullRequest, pullRequestCount: broker.list().length };
}

export function runLocalDemo(input: {
  runtime: {
    execute(task: {
      id: string;
      confidence?: "high" | "medium";
      summary?: string;
      ambiguous?: boolean;
    }): {
      outcome: string;
      confidence?: string;
    };
  };
  broker: DemoBroker;
  gate: { summary: string; exitCode: number };
  workspace?: string;
  fixtureDir?: string;
  pullRequestKey?: string;
}): LocalDemoResult {
  if (input.workspace) {
    if (!input.fixtureDir)
      throw new Error("validation: fixture directory missing");
    return runFixtureDemo({
      runtime: input.runtime,
      broker: input.broker,
      gate: input.gate,
      workspace: input.workspace,
      fixtureDir: input.fixtureDir,
      pullRequestKey: input.pullRequestKey ?? "m1-goal",
    });
  }
  input.runtime.execute({ id: "plan", confidence: "high" });
  const implementation = input.runtime.execute({
    id: "implement",
    confidence: "medium",
  });
  const questions = implementation.confidence === "high" ? [] : ["DEC-medium"];
  const gate = input.gate.exitCode === 0 ? "pass" : "fail";
  const opened = input.broker.openPullRequest("run-1");
  input.runtime.execute({ id: "pull-request", ambiguous: true });
  const resumed = input.broker.openPullRequest("run-1");
  return {
    questions,
    gate,
    pullRequest: opened,
    resumed,
    openCount: opened.id === resumed.id ? 1 : 2,
    merged: opened.merged,
  };
}
