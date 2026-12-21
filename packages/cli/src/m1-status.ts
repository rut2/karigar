import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { LocalDemoResult } from "@karigar/worker";

export type M1Status = {
  runId: "m1-goal";
  state: "waiting_human" | "paused" | "running";
  resumeState: "waiting_human" | "running";
  decisionId: string | null;
  question: string | null;
  alternatives: string[];
  evidenceRefs: string[];
  choice: string;
  summary: string;
  gate: "pass" | "fail";
  failingCommand: string[];
  fixtureCommand: string[];
  fixtureGate: "pass" | "fail";
  fixtureOutput: string;
  evidencePath: string;
  candidateSha: string;
  baseSha: string;
  acceptedHashes: string[];
  planAttemptId: "attempt-plan";
  implementAttemptId: "attempt-implement";
  planExecutions: 1;
  pullRequestUrl: string;
  pullRequestId: string;
  requirementIds: string[];
  decisionRecords: Array<{ decisionId: string; path: string }>;
  merged: false;
  pullRequestCount: number;
  answers: Array<{ decisionId: string; revision: string }>;
  events: Array<{ type: string; decisionId?: string; revision?: string }>;
};

export function statusFile(directory: string): string {
  return path.join(directory, ".karigar-local", "status.json");
}

export function loadStatus(directory: string): M1Status | undefined {
  try {
    return JSON.parse(readFileSync(statusFile(directory), "utf8")) as M1Status;
  } catch {
    return undefined;
  }
}

export function saveStatus(directory: string, status: M1Status): void {
  writeFileSync(statusFile(directory), JSON.stringify(status));
}

export function buildStatus(
  demo: LocalDemoResult,
  pullRequest?: { url: string; id: string },
): M1Status {
  const pullRequestUrl = pullRequest?.url ?? demo.pullRequest.url ?? "";
  const pullRequestId = pullRequest?.id ?? demo.pullRequest.id;
  return {
    runId: "m1-goal",
    state: "waiting_human",
    resumeState: "waiting_human",
    decisionId: "DEC-medium",
    question:
      "Medium confidence. Confirm the implementation choice before continuing.",
    alternatives: demo.alternatives ?? ["Throw on failure"],
    evidenceRefs: demo.evidenceRefs ?? ["failing-check.ts"],
    choice: demo.choice ?? "Use a boolean export",
    summary: `Waiting on you for DEC-medium. The lying test gate failed. Pull request ${pullRequestUrl} is open and nothing is merged.`,
    gate: demo.gate,
    failingCommand: demo.failingCommand ?? [],
    fixtureCommand: demo.fixtureCommand ?? [],
    fixtureGate: demo.fixtureGate ?? "pass",
    fixtureOutput: demo.fixtureOutput ?? "",
    evidencePath: demo.evidencePath ?? "",
    candidateSha: demo.candidateSha ?? "",
    baseSha: demo.baseSha ?? "",
    acceptedHashes: demo.acceptedHashes ?? [],
    planAttemptId: "attempt-plan",
    implementAttemptId: "attempt-implement",
    planExecutions: 1,
    pullRequestUrl,
    pullRequestId,
    requirementIds: demo.requirementIds ?? ["R1"],
    decisionRecords: demo.decisionRecords ?? [],
    merged: false,
    pullRequestCount: 1,
    answers: [],
    events: [
      { type: "RunCreated" },
      { type: "DecisionRecorded", decisionId: "DEC-plan" },
      { type: "DecisionRecorded", decisionId: "DEC-medium" },
      { type: "HumanResponseRequired", decisionId: "DEC-medium" },
      { type: "GateEvaluated" },
    ],
  };
}

export function answerStatus(
  status: M1Status,
  decisionId: string | undefined,
  revision: string | undefined,
): { exitCode: number; stdout: string; status: M1Status } {
  if (!decisionId || !revision) {
    return {
      exitCode: 1,
      stdout: "validation: missing decision or revision\n",
      status,
    };
  }
  if (revision !== status.candidateSha) {
    return {
      exitCode: 2,
      stdout: JSON.stringify({
        error: "stale_revision",
        candidateSha: status.candidateSha,
        runId: status.runId,
      }),
      status,
    };
  }
  if (status.answers.some((answer) => answer.decisionId === decisionId)) {
    return {
      exitCode: 1,
      stdout: JSON.stringify({
        error: "validation",
        events: status.events,
        runId: status.runId,
      }),
      status,
    };
  }
  const next: M1Status = {
    ...status,
    state: "running",
    resumeState: "running",
    decisionId: null,
    question: null,
    summary: `DEC-medium was answered. Pull request ${status.pullRequestUrl} is still open and nothing is merged.`,
    answers: [...status.answers, { decisionId, revision }],
    events: [
      ...status.events,
      { type: "AnswerRecorded", decisionId, revision },
    ],
  };
  return { exitCode: 0, stdout: JSON.stringify(next), status: next };
}

export function pauseStatus(status: M1Status): {
  exitCode: number;
  stdout: string;
  status: M1Status;
} {
  if (status.state === "paused") {
    return {
      exitCode: 1,
      stdout: JSON.stringify({ error: "validation", runId: status.runId }),
      status,
    };
  }
  const next: M1Status = {
    ...status,
    resumeState: status.state,
    state: "paused",
    summary: `Run ${status.runId} is paused. Accepted work is unchanged.`,
  };
  return { exitCode: 0, stdout: JSON.stringify(next), status: next };
}

export function resumeStatus(status: M1Status): {
  exitCode: number;
  stdout: string;
  status: M1Status;
} {
  if (status.state !== "paused") {
    return {
      exitCode: 1,
      stdout: JSON.stringify({ error: "validation", runId: status.runId }),
      status,
    };
  }
  const next: M1Status = {
    ...status,
    state: status.resumeState,
    summary: `Run ${status.runId} resumed at ${status.resumeState}. The accepted plan stage was not run again.`,
  };
  return { exitCode: 0, stdout: JSON.stringify(next), status: next };
}

export function graphStatus(status: M1Status): string {
  const implement =
    status.answers.length > 0 ? "accepted" : "waiting_human";
  return JSON.stringify({
    runId: status.runId,
    planExecutions: status.planExecutions,
    stages: [
      {
        id: "plan",
        state: "accepted",
        hash: status.candidateSha,
        attemptId: status.planAttemptId,
      },
      {
        id: "implement",
        state: implement,
        hash: status.candidateSha,
        attemptId: status.implementAttemptId,
      },
    ],
  });
}

export function evidenceStatus(status: M1Status, revision?: string): string {
  if (revision && revision !== status.candidateSha) {
    return JSON.stringify({
      candidateSha: status.candidateSha,
      artifacts: [],
      gate: null,
    });
  }
  return JSON.stringify({
    candidateSha: status.candidateSha,
    gate: {
      status: status.gate,
      summary: "pass",
      command: status.failingCommand,
      fixtureGate: status.fixtureGate,
      fixtureCommand: status.fixtureCommand,
      fixtureOutput: status.fixtureOutput,
    },
    artifacts: status.acceptedHashes.map((hash) => ({
      path: "failing-check.ts",
      hash,
    })),
  });
}

export function retryStatus(status: M1Status): M1Status {
  return {
    ...status,
    pullRequestCount: 1,
    events: [...status.events, { type: "Reconciled" }],
    summary: `Retry reconciled to ${status.pullRequestUrl}. No second pull request was opened.`,
  };
}
