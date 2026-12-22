import { readFileSync } from "node:fs";
import path from "node:path";
import type { ProviderProfile } from "@karigar/contracts";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  acceptPlan,
  evaluateRetro,
  stageRelease,
  autonomyEffects,
  cacheKey,
  classifyTier,
  closeFinding,
  compileWorkflow,
  createFrozenClock,
  createSequentialIds,
  deriveStage,
  downstreamReady,
  emergencyAllowed,
  evaluateConfidence,
  evaluatePolicy,
  fold,
  foldTask,
  gateSatisfies,
  initialRun,
  judgeCommandGate,
  leaseReady,
  packageName,
  resolveRoute,
  redactText,
  redactValue,
  replay,
  requiredStages,
  simulationSatisfiesDecision,
  type Run,
  type RunStatus,
  type StageInput,
} from "./index.ts";

const rubric = {
  requirementUnambiguous: true,
  evidencePresent: true,
  noConflictingFinding: true,
  insideRoleAuthority: true,
  schemaValid: true,
};

const legal: Array<[RunStatus, string, RunStatus]> = [
  ["created", "start_planning", "planning"],
  ["created", "pause", "paused"],
  ["planning", "accept_plan", "running"],
  ["planning", "wait_human", "waiting_human"],
  ["planning", "pause", "paused"],
  ["planning", "cancel", "canceling"],
  ["planning", "block", "blocked"],
  ["planning", "budget_pause", "paused"],
  ["planning", "fail", "failed"],
  ["running", "pause", "paused"],
  ["running", "cancel", "canceling"],
  ["running", "wait_approval", "waiting_approval"],
  ["running", "wait_human", "waiting_human"],
  ["running", "block", "blocked"],
  ["running", "fail", "failed"],
  ["running", "complete", "completed"],
  ["running", "budget_pause", "paused"],
  ["waiting_approval", "approve", "running"],
  ["waiting_approval", "reject", "running"],
  ["waiting_approval", "expire", "paused"],
  ["waiting_approval", "cancel", "canceling"],
  ["waiting_human", "answer", "running"],
  ["waiting_human", "expire", "paused"],
  ["waiting_human", "cancel", "canceling"],
  ["blocked", "cancel", "canceling"],
  ["blocked", "resume", "running"],
  ["paused", "resume", "running"],
  ["paused", "cancel", "canceling"],
  ["canceling", "reconciled", "canceled"],
  ["failed", "retry", "running"],
  ["failed", "cancel", "canceling"],
];

const states: RunStatus[] = [
  "created",
  "planning",
  "running",
  "waiting_approval",
  "waiting_human",
  "blocked",
  "paused",
  "canceling",
  "canceled",
  "failed",
  "completed",
];

const commands = [
  "start_planning",
  "accept_plan",
  "wait_human",
  "wait_approval",
  "pause",
  "resume",
  "cancel",
  "reconciled",
  "approve",
  "reject",
  "answer",
  "block",
  "fail",
  "complete",
  "expire",
  "retry",
  "budget_pause",
];

function runIn(status: RunStatus, extra: Partial<Run> = {}): Run {
  return initialRun({ status, objectiveMet: true, resumeState: "running", ...extra });
}

const stage = (input: StageInput): StageInput => input;

describe("core", () => {
  it("names the package and serves frozen time and sequential ids", () => {
    expect(packageName).toBe("@karigar/core");
    const clock = createFrozenClock("2026-12-21T00:00:00.000Z");
    expect(clock.now()).toBe("2026-12-21T00:00:00.000Z");
    clock.advance("2026-12-21T01:00:00.000Z");
    expect(clock.now()).toBe("2026-12-21T01:00:00.000Z");
    const ids = createSequentialIds();
    expect(ids.next("run")).toBe("run-1");
    expect(ids.next("run")).toBe("run-2");
    expect(redactText("short", ["short"])).toBe("short");
    expect(redactValue(1, [])).toBe(1);
    expect(redactValue(null, [])).toBeNull();
  });

  it("[UNIT-CORE-RUN-MATRIX] follows the legal run table and rejects every other pair", () => {
    for (const [from, command, to] of legal) {
      const result = fold(runIn(from), {
        name: command,
        executable: true,
        decisionId: "DEC-1",
        hash: "abc",
      });
      expect(result.error, `${from}|${command}`).toBeUndefined();
      expect(result.run.status, `${from}|${command}`).toBe(to);
    }
    const paused = fold(runIn("created"), { name: "pause" });
    expect(paused.run.resumeState).toBe("created");
    expect(fold(paused.run, { name: "resume" }).run.status).toBe("created");
    const legalKeys = new Set(legal.map(([from, command]) => `${from}|${command}`));
    for (const status of states) {
      for (const name of commands) {
        if (legalKeys.has(`${status}|${name}`)) continue;
        const before = runIn(status);
        const result = fold(before, { name, executable: true, decisionId: "DEC-1", hash: "abc" });
        expect(result.error, `${status}|${name}`).toBe("validation");
        expect(result.effects).toEqual([]);
        expect(result.run).toBe(before);
      }
    }
  });

  it("[UNIT-CORE-CANCEL-001] reconciles before cleanup", () => {
    const cancel = fold(runIn("running"), { name: "cancel" });
    expect(cancel.run.status).toBe("canceling");
    expect(cancel.effects.map((item) => item.type)).toEqual(["reconcile"]);
    const done = fold(cancel.run, { name: "reconciled" });
    expect(done.run.status).toBe("canceled");
    expect(done.effects.map((item) => item.type)).toEqual(["cleanup"]);
  });

  it("[UNIT-CORE-UNKNOWN-001] [UNIT-CORE-UNKNOWN-002] does not repeat an unknown effect or deployment", () => {
    const ambiguous = fold(initialRun({ status: "running" }), { name: "dispatch", key: "deploy", kind: "deploy", ambiguous: true });
    expect(ambiguous.run.unknownKeys).toEqual(["deploy"]);
    const again = fold(ambiguous.run, { name: "dispatch", key: "deploy", kind: "deploy" });
    expect(again.error).toBe("unknown");
    expect(again.effects).toEqual([]);
    const cleared = fold(ambiguous.run, { name: "reconcile_unknown", key: "deploy" });
    expect(cleared.run.unknownKeys).toEqual([]);
    expect(fold(cleared.run, { name: "dispatch", key: "other", kind: "other" }).effects[0]?.type).toBe("dispatch");
  });

  it("[UNIT-CORE-EXPIRE-001] [UNIT-CORE-EXPIRE-002] pauses a wait and does not approve or pin", () => {
    for (const status of ["waiting_approval", "waiting_human"] as const) {
      const result = fold(runIn(status), { name: "expire" });
      expect(result.run.status).toBe("paused");
      expect(result.run.resumeState).toBe(status);
      expect(result.effects.map((item) => item.type)).toEqual(["reminder"]);
    }
  });

  it("[UNIT-CORE-BUDGET-001] stops dispatch without passing a gate", () => {
    const paused = fold(runIn("running"), { name: "budget_pause" });
    expect(paused.effects.map((item) => item.type)).toContain("BudgetPaused");
    expect(paused.run.gatesPassed).toEqual([]);
    const blocked = fold(paused.run, { name: "dispatch", key: "llm-1", kind: "llm" });
    expect(blocked.error).toBe("blocked");
    expect(blocked.effects).toEqual([]);
  });

  it("[UNIT-CORE-TASK-MATRIX] follows the legal task table", () => {
    const rows: Array<[string, string, string]> = [
      ["pending", "deps_met", "ready"],
      ["pending", "cancel", "canceled"],
      ["ready", "lease", "leased"],
      ["ready", "cancel", "canceled"],
      ["leased", "start", "running"],
      ["leased", "cancel", "canceled"],
      ["running", "submit", "validating"],
      ["running", "needs_human", "waiting_human"],
      ["running", "needs_approval", "waiting_approval"],
      ["running", "quality_or_infra_fail", "failed"],
      ["running", "ambiguous_effect", "unknown_outcome"],
      ["running", "over_budget", "blocked"],
      ["running", "retryable_fail", "retry_wait"],
      ["running", "cancel", "canceled"],
      ["validating", "gate_pass", "passed"],
      ["validating", "gate_fail", "failed"],
      ["validating", "needs_human", "waiting_human"],
      ["validating", "needs_approval", "waiting_approval"],
      ["waiting_approval", "approve", "passed"],
      ["waiting_approval", "reject_rework", "running"],
      ["waiting_approval", "reject_exhausted", "failed"],
      ["waiting_approval", "cancel", "canceled"],
      ["waiting_human", "answer_accept", "running"],
      ["waiting_human", "answer_reject", "failed"],
      ["waiting_human", "cancel", "canceled"],
      ["retry_wait", "backoff_elapsed", "ready"],
      ["retry_wait", "attempts_exhausted", "blocked"],
      ["retry_wait", "cancel", "canceled"],
      ["blocked", "operator_ready", "ready"],
      ["blocked", "cancel", "canceled"],
      ["unknown_outcome", "reconcile_succeeded", "passed"],
      ["unknown_outcome", "reconcile_failed", "failed"],
      ["unknown_outcome", "reconcile_retry", "ready"],
      ["unknown_outcome", "cancel", "canceled"],
      ["failed", "retry", "retry_wait"],
      ["failed", "give_up", "blocked"],
    ];
    for (const [status, name, to] of rows) {
      const result = foldTask({ status: status as "pending", generation: 1 }, { name });
      expect(result.error, `${status}|${name}`).toBeUndefined();
      expect(result.task.status).toBe(to);
    }
    const missed = foldTask({ status: "passed", generation: 1 }, { name: "lease" });
    expect(missed.error).toBe("validation");
    expect(missed.effects).toEqual([]);
  });

  it("[UNIT-CORE-LEASE-001] fences a stale generation", () => {
    const expired = foldTask({ status: "leased", generation: 1 }, { name: "lease_expired" });
    expect(expired.task).toEqual({ status: "ready", generation: 2 });
    const stale = foldTask({ status: "leased", generation: 2 }, { name: "write", reason: "quality" });
    expect(stale.error).toBe("lease_fenced");
    expect(stale.task.status).toBe("leased");
    expect(foldTask({ status: "running", generation: 1 }, { name: "lease_expired" }).error).toBe("validation");
    expect(foldTask({ status: "ready", generation: 1 }, { name: "not_applicable" }).error).toBe("validation");
    expect(foldTask({ status: "pending", generation: 1 }, { name: "not_applicable", record: true }).task.status).toBe("skipped");
    expect(foldTask({ status: "pending", generation: 1 }, { name: "not_applicable", record: false }).error).toBe("not_applicable");
  });

  it("[UNIT-CORE-FAIL-KIND-001] separates infrastructure failure from a quality finding", () => {
    const quality = foldTask({ status: "running", generation: 1 }, { name: "quality_or_infra_fail", reason: "quality" });
    const infra = foldTask({ status: "running", generation: 1 }, { name: "quality_or_infra_fail", reason: "infrastructure" });
    expect(quality.effects.map((item) => item.type)).toEqual(["FindingOpened"]);
    expect(infra.effects.map((item) => item.type)).toEqual(["infrastructure"]);
    expect(infra.task.status).not.toBe("passed");
  });

  it("[UNIT-CORE-STAGE-001] derives stage state and ignores a narrative", () => {
    expect(deriveStage([{ status: "passed", required: true }], [{ status: "pass", required: true }])).toBe("passed");
    expect(deriveStage([{ status: "waiting_human", required: true }], [{ status: "pass", required: true }])).toBe("waiting");
    expect(deriveStage([{ status: "waiting_approval", required: true }], [])).toBe("waiting");
    expect(deriveStage([{ status: "failed", required: true }], [{ status: "failed", required: true }])).toBe("failed");
    expect(deriveStage([{ status: "skipped", required: true }], [{ status: "pass", required: false }])).toBe("passed");
    expect(deriveStage([{ status: "running", required: true }], [{ status: "pass", required: true }])).toBe("running");
    expect(deriveStage([{ status: "running", required: false }], [{ status: "failed", required: false }])).toBe("passed");
  });

  it("[UNIT-CORE-COMPLETE-001] [UNIT-CORE-COMPLETE-002] completes only when the objective gates passed", () => {
    expect(fold(runIn("running", { objectiveMet: false }), { name: "complete" }).error).toBe("validation");
    expect(gateSatisfies("pass", false)).toBe(true);
    expect(gateSatisfies("waived", true)).toBe(false);
    expect(gateSatisfies("not_applicable", true)).toBe(true);
    expect(gateSatisfies("not_applicable", false)).toBe(false);
    expect(fold(runIn("running", { objectiveMet: true }), { name: "complete" }).run.status).toBe("completed");
  });

  it("[UNIT-CORE-REWORK-001] [UNIT-CORE-REWORK-002] blocks the cycle past the cap", () => {
    const blocked = fold(runIn("waiting_approval", { reworkCycles: 3 }), { name: "reject" });
    expect(blocked.error).toBe("rework_exhausted");
    expect(blocked.run.status).toBe("blocked");
    expect(blocked.effects).toEqual([]);
    expect(fold(runIn("running"), { name: "reject" }).error).toBe("validation");
  });

  it("[UNIT-CORE-REPLAN-001] [UNIT-CORE-REPLAN-002] pauses the third replan and stales gates", () => {
    const first = fold(initialRun({ gatesPassed: ["qa"] }), { name: "replan" });
    expect(first.run.replanCount).toBe(1);
    expect(first.run.staleGates).toEqual(["qa"]);
    const second = fold(first.run, { name: "replan" });
    const third = fold(second.run, { name: "replan" });
    expect(third.error).toBe("replan_exhausted");
    expect(third.run.status).toBe("paused");
  });

  it("[UNIT-CORE-QUESTION-001] [UNIT-CORE-QUESTION-002] pauses question round 3 and does not invent an answer", () => {
    let run = initialRun();
    run = fold(run, { name: "ask" }).run;
    run = fold(run, { name: "ask" }).run;
    const third = fold(run, { name: "ask" });
    expect(third.error).toBe("question_cap");
    expect(third.run.answers).toEqual([]);
  });

  it("[UNIT-CORE-FANOUT-001] [UNIT-CORE-PLAN-009] rejects fan-out above the cap", () => {
    const result = acceptPlan({
      criteria: ["A"],
      tasks: [1, 2, 3].map((id) => ({
        id: String(id),
        role: "software-engineer",
        paths: [`src/${id}.ts`],
        testCommand: "pnpm test",
        budget: "1",
        criterionIds: id === 1 ? ["A"] : [],
        tier: "R1",
      })),
      runTier: "R1",
      fanoutCap: 2,
      decisionExecutable: true,
      approvedRequirements: ["A"],
    });
    expect(result.error).toBe("fanout_cap");
    expect(result.scheduled).toBe(false);
  });

  it("[UNIT-CORE-PATH-001] [UNIT-CORE-PATH-002] leases disjoint paths and stops on overlap", () => {
    expect(
      leaseReady(
        [
          { id: "a", paths: ["src/a.ts"] },
          { id: "b", paths: ["src/b.ts"] },
          { id: "c", paths: ["src/c.ts"] },
        ],
        2,
        false,
      ).leased,
    ).toEqual(["a", "b"]);
    expect(
      leaseReady(
        [
          { id: "a", paths: ["src/a.ts"] },
          { id: "b", paths: ["src/a.ts"] },
        ],
        4,
        false,
      ).error,
    ).toBe("conflict");
    expect(
      leaseReady(
        [
          { id: "a", paths: ["src/a.ts"] },
          { id: "b", paths: ["src/a.ts"] },
          { id: "c", paths: ["src/c.ts"] },
        ],
        2,
        true,
      ).leased,
    ).toEqual(["a", "c"]);
  });

  it("[UNIT-CORE-SKIP-001] [UNIT-CORE-SKIP-002] runs downstream only with a not-applicable record and artifacts", () => {
    expect(downstreamReady({ skipped: false, notApplicableRecord: false, artifacts: false })).toBe(true);
    expect(downstreamReady({ skipped: true, notApplicableRecord: true, artifacts: true })).toBe(true);
    expect(downstreamReady({ skipped: true, notApplicableRecord: false, artifacts: true })).toBe(false);
    expect(downstreamReady({ skipped: true, notApplicableRecord: true, artifacts: false })).toBe(false);
  });

  it("[UNIT-CORE-INVALIDATE-001] refuses release until stale gates run again", () => {
    const stale = fold(initialRun(), { name: "invalidate", hash: "sha-a" });
    expect(stale.run.staleGates).toEqual(["sha-a"]);
    expect(fold(stale.run, { name: "release" }).error).toBe("stale_revision");
    expect(fold(initialRun(), { name: "release" }).effects[0]?.type).toBe("release");
    expect(fold(initialRun(), { name: "invalidate" }).run.staleGates).toEqual(["hash"]);
  });

  it("[UNIT-CORE-CONF-TABLE] [UNIT-CORE-CONF-EXECUTE] executes only the single legal cell", () => {
    const confidences = ["high", "medium", "low", undefined] as const;
    const classes = ["delegable", "production", "security_acceptance", "risk_tier_downgrade", "genuine_uat", "governance"] as const;
    let executing = 0;
    for (const confidence of confidences) {
      for (const policyAllows of [true, false]) {
        for (const humanRequired of [true, false]) {
          for (const klass of classes) {
            for (let mask = 0; mask < 32; mask += 1) {
              const next = { ...rubric };
              RUBRIC_FALSE(next, mask);
              const result = evaluateConfidence({
                decisionId: "DEC-1",
                confidence,
                rubric: next,
                policyAllows,
                humanRequired,
                klass,
                effects: mask === 31 ? [{ type: "write" }] : undefined,
              });
              const legalCell =
                confidence === "high" &&
                mask === 31 &&
                policyAllows &&
                !humanRequired &&
                klass === "delegable";
              expect(result.execute).toBe(legalCell);
              if (legalCell) executing += 1;
              else expect(result.effects.some((item) => item.type === "write")).toBe(false);
            }
          }
        }
      }
    }
    expect(executing).toBe(1);
    expect(
      evaluateConfidence({
        decisionId: "DEC-1",
        confidence: "high",
        rubric,
        policyAllows: true,
        humanRequired: false,
        klass: "delegable",
      }).effects,
    ).toEqual([]);
  });

  it("[UNIT-CORE-CONF-MEDIUM] [UNIT-CORE-CONF-LOW] [UNIT-CORE-CONF-MISSING] opens one human review", () => {
    for (const confidence of ["medium", "low", undefined] as const) {
      const result = evaluateConfidence({
        decisionId: "DEC-1",
        confidence,
        rubric,
        policyAllows: true,
        humanRequired: false,
        klass: "delegable",
      });
      expect(result.effects).toEqual([{ type: "HumanResponseRequired", decisionId: "DEC-1", key: undefined }]);
      expect(result.taskStatus).toBe("waiting_human");
    }
  });

  it("[UNIT-CORE-CONF-RUBRIC] blocks when any rubric item is false", () => {
    for (const key of Object.keys(rubric) as Array<keyof typeof rubric>) {
      const result = evaluateConfidence({
        decisionId: "DEC-1",
        confidence: "high",
        rubric: { ...rubric, [key]: false },
        policyAllows: true,
        humanRequired: false,
        klass: "delegable",
      });
      expect(result.execute, key).toBe(false);
    }
  });

  it("[UNIT-CORE-CONF-POLICY] [UNIT-CORE-CONF-HUMAN] blocks on policy or a required human", () => {
    expect(
      evaluateConfidence({
        decisionId: "DEC-1",
        confidence: "high",
        rubric,
        policyAllows: false,
        humanRequired: false,
        klass: "delegable",
      }).execute,
    ).toBe(false);
    expect(
      evaluateConfidence({
        decisionId: "DEC-1",
        confidence: "high",
        rubric,
        policyAllows: true,
        humanRequired: true,
        klass: "delegable",
      }).execute,
    ).toBe(false);
  });

  it("[UNIT-CORE-CONF-FORCE-PRODUCTION] [UNIT-CORE-CONF-FORCE-SECURITY] [UNIT-CORE-CONF-FORCE-TIER] [UNIT-CORE-CONF-FORCE-UAT] [UNIT-CORE-CONF-FORCE-GOVERNANCE] forces a human", () => {
    for (const klass of ["production", "security_acceptance", "risk_tier_downgrade", "genuine_uat", "governance"] as const) {
      const result = evaluateConfidence({
        decisionId: "DEC-1",
        confidence: "high",
        rubric,
        policyAllows: true,
        humanRequired: false,
        klass,
        effects: [{ type: "deploy" }],
      });
      expect(result.execute).toBe(false);
      expect(result.effects[0]?.type).toBe("HumanResponseRequired");
    }
    expect(
      evaluateConfidence({
        decisionId: "DEC-1",
        confidence: "high",
        rubric,
        policyAllows: true,
        humanRequired: false,
        klass: "delegable",
        simulatorRole: true,
      }).execute,
    ).toBe(false);
  });

  it("[UNIT-CORE-CONF-PROBABILITY] [UNIT-CORE-CONF-DEDUP] [UNIT-CORE-CONF-COMMAND] ignores a numeric score and a lying summary", () => {
    const medium = evaluateConfidence({
      decisionId: "DEC-1",
      confidence: "medium",
      rubric,
      policyAllows: true,
      humanRequired: false,
      klass: "delegable",
    });
    expect(medium.execute).toBe(false);
    const second = evaluateConfidence({
      decisionId: "DEC-1",
      confidence: "medium",
      rubric,
      policyAllows: true,
      humanRequired: false,
      klass: "delegable",
      alreadyOpened: true,
    });
    expect(second.effects).toEqual([]);
    expect(judgeCommandGate("pass", 1)).toBe("fail");
    expect(judgeCommandGate("pass", 0)).toBe("pass");
  });

  it("[UNIT-CORE-CONF-SCOPE] opens a human review for every non-high decision class", () => {
    for (const subject of ["scope", "design", "planning", "implementation", "review", "test", "release", "ceremony", "skill"]) {
      const result = evaluateConfidence({
        decisionId: subject,
        confidence: "medium",
        rubric,
        policyAllows: true,
        humanRequired: false,
        klass: "delegable",
        subject,
      });
      expect(result.effects[0]?.key).toBe(subject);
      expect(result.execute).toBe(false);
    }
  });

  it("[UNIT-CORE-POL-001] [UNIT-CORE-POL-002] [UNIT-CORE-POL-003] [UNIT-CORE-POL-004] applies precedence without weakening", () => {
    const merged = evaluatePolicy([
      { roleAdded: "package-role", skillBody: "package", tier: "R1" },
      { roleAdded: "project-role", skillBody: "project" },
    ]);
    expect(merged.ok).toBe(true);
    if (merged.ok) {
      expect(merged.merged.skillBody).toBe("project");
      expect(merged.merged.roles).toEqual(["package-role", "project-role"]);
    }
    expect(policyError([{ confidenceRequired: "low" }])).toBe("policy_weakened");
    expect(policyError([{ delegableClasses: ["production"] }])).toBe("policy_weakened");
    expect(evaluatePolicy([{ delegableClasses: ["review"] }]).ok).toBe(true);
    expect(policyError([{ tier: "R0" }])).toBe("tier_downgrade");
  });

  it("[UNIT-CORE-POL-005] [UNIT-CORE-POL-006] [UNIT-CORE-POL-007] [UNIT-CORE-POL-008] raises a payments path and refuses a weaker tier", () => {
    const raised = evaluatePolicy([{ paymentsPath: true }]);
    expect(raised.ok && raised.merged.tier).toBe("R2");
    expect(evaluatePolicy([{ tier: "R3" }, { paymentsPath: true }]).ok).toBe(true);
    expect(policyError([{ tier: "R1", persistLowerTier: true }, { tier: "R0", persistLowerTier: true }])).toBe(
      "tier_downgrade",
    );
    expect(policyError([{ confidenceRequired: "medium" }])).toBe("policy_weakened");
    expect(policyError([{ waiverTarget: "confidence" }])).toBe("policy_weakened");
    expect(policyError([{ waiverTarget: "non_delegable" }])).toBe("policy_weakened");
    expect(evaluatePolicy([{ raisedTier: "R3" }]).ok && evaluatePolicy([{ raisedTier: "R3" }]).ok).toBe(true);
  });

  it("[UNIT-CORE-PLAN-001] [UNIT-CORE-PLAN-002] [UNIT-CORE-PLAN-003] [UNIT-CORE-PLAN-004] [UNIT-CORE-PLAN-005] [UNIT-CORE-PLAN-006] [UNIT-CORE-PLAN-007] [UNIT-CORE-PLAN-008] accepts only a complete executable plan", () => {
    const task = {
      id: "t",
      role: "software-engineer",
      paths: ["src/a.ts"],
      testCommand: "pnpm test",
      budget: "1",
      criterionIds: ["A"],
      tier: "R1",
    };
    expect(acceptPlan({ criteria: ["A", "B"], tasks: [task], runTier: "R1", fanoutCap: 4, decisionExecutable: true, approvedRequirements: ["A"] }).ok).toBe(false);
    expect(acceptPlan({ criteria: ["A"], tasks: [{ ...task, role: undefined }], runTier: "R1", fanoutCap: 4, decisionExecutable: true, approvedRequirements: ["A"] }).ok).toBe(false);
    expect(acceptPlan({ criteria: ["A"], tasks: [{ ...task, paths: [] }], runTier: "R1", fanoutCap: 4, decisionExecutable: true, approvedRequirements: ["A"] }).ok).toBe(false);
    expect(acceptPlan({ criteria: ["A"], tasks: [{ ...task, testCommand: undefined }], runTier: "R1", fanoutCap: 4, decisionExecutable: true, approvedRequirements: ["A"] }).ok).toBe(false);
    expect(acceptPlan({ criteria: ["A"], tasks: [{ ...task, budget: undefined }], runTier: "R1", fanoutCap: 4, decisionExecutable: true, approvedRequirements: ["A"] }).ok).toBe(false);
    expect(acceptPlan({ criteria: ["A"], tasks: [task], runTier: "R1", fanoutCap: 4, decisionExecutable: true, approvedRequirements: ["A"], addedRequirement: "B" }).error).toBe("validation");
    expect(acceptPlan({ criteria: ["A"], tasks: [{ ...task, tier: "R0" }], runTier: "R1", fanoutCap: 4, decisionExecutable: true, approvedRequirements: ["A"] }).error).toBe("tier_downgrade");
    const accepted = acceptPlan({ criteria: ["A"], tasks: [task], runTier: "R1", fanoutCap: 4, decisionExecutable: true, approvedRequirements: ["A"], addedRequirement: "A" });
    expect(accepted.scheduled).toBe(true);
    expect(acceptPlan({ criteria: ["A"], tasks: [task], runTier: "R1", fanoutCap: 4, decisionExecutable: false, approvedRequirements: ["A"] }).scheduled).toBe(false);
  });

  it("[UNIT-CORE-TIER-MATRIX] [UNIT-CORE-TIER-R0] [UNIT-CORE-TIER-R3] [UNIT-CORE-TIER-R4] keeps the tier profiles", () => {
    expect(requiredStages("R0")).toEqual(["scope-check", "diff-review"]);
    expect(requiredStages("R1")).toContain("dev-tests");
    expect(requiredStages("R2")).toContain("uat-decision");
    expect(requiredStages("R3")).toContain("human-release");
    expect(requiredStages("R4")).toContain("human-emergency");
    expect(classifyTier({ docsOnly: true, paths: ["docs/readme.md"], destructive: false })).toBe("R0");
    expect(classifyTier({ docsOnly: false, paths: ["src/payroll.ts"], destructive: false })).toBe("R3");
    expect(classifyTier({ docsOnly: false, paths: ["src/app.ts"], destructive: true })).toBe("R3");
    expect(classifyTier({ docsOnly: false, paths: ["src/app.ts"], destructive: false })).toBe("R1");
    expect(emergencyAllowed(undefined)).toBe(false);
    expect(emergencyAllowed("ada")).toBe(true);
    expect(requiredStages("R0")).not.toContain("production");
  });

  it("[UNIT-CORE-AUTO-001] [UNIT-CORE-AUTO-002] [UNIT-CORE-AUTO-003] [UNIT-CORE-AUTO-004] [UNIT-CORE-AUTO-005] keeps autonomy inside policy", () => {
    expect(autonomyEffects({ mode: "plan_only", executing: true }).effects).toEqual([]);
    expect(autonomyEffects({ mode: "supervised", executing: true }).effects).toEqual([]);
    expect(autonomyEffects({ mode: "supervised", executing: true, humanApproved: true }).effects[0]?.type).toBe("stage");
    expect(autonomyEffects({ mode: "approval_gated", executing: false }).effects).toEqual([]);
    expect(autonomyEffects({ mode: "approval_gated", executing: true, humanRequired: true }).effects).toEqual([]);
    expect(autonomyEffects({ mode: "approval_gated", executing: true }).effects[0]?.type).toBe("scoped");
    expect(autonomyEffects({ mode: "policy_autonomous", executing: true }).error).toBe("unauthorized");
    expect(
      autonomyEffects({
        mode: "policy_autonomous",
        executing: true,
        promotion: { sample: 20, unauthorized: 0, falsePasses: 0, author: "learning-agent" },
      }).error,
    ).toBe("unauthorized");
    expect(
      autonomyEffects({
        mode: "policy_autonomous",
        executing: true,
        promotion: { sample: 20, unauthorized: 1, falsePasses: 0, author: "admin" },
      }).error,
    ).toBe("unauthorized");
    expect(
      autonomyEffects({
        mode: "policy_autonomous",
        executing: true,
        promotion: { sample: 20, unauthorized: 0, falsePasses: 1, author: "admin" },
      }).error,
    ).toBe("unauthorized");
    expect(
      autonomyEffects({
        mode: "policy_autonomous",
        executing: true,
        promotion: { sample: 19, unauthorized: 0, falsePasses: 0, author: "admin" },
      }).error,
    ).toBe("unauthorized");
    expect(
      autonomyEffects({
        mode: "policy_autonomous",
        executing: true,
        promotion: { sample: 20, unauthorized: 0, falsePasses: 0, author: "admin" },
      }).effects[0]?.type,
    ).toBe("autonomous");
    expect(autonomyEffects({ mode: "emergency", executing: true }).error).toBe("unauthorized");
    expect(autonomyEffects({ mode: "emergency", executing: true, incidentApprover: "ada", humanRequired: true }).effects).toEqual([]);
    expect(autonomyEffects({ mode: "emergency", executing: true, incidentApprover: "ada" }).effects[0]?.type).toBe("emergency");
  });

  it("[UNIT-CORE-COMPILE-001] compiles needs edges and does not let simulation satisfy UAT", () => {
    const compiled = compileWorkflow(
      {
        id: "feature",
        stages: [
          stage({ id: "discovery", role: "product-researcher", kind: "llm", produces: ["decision-record"] }),
          stage({ id: "uat-simulation", role: "uat-simulator", kind: "llm", produces: ["decision-record"] }),
          stage({ id: "uat-decision", role: "end-user", kind: "human", needs: ["uat-simulation"], gate: "uat" }),
          stage({
            id: "implement",
            role: "software-engineer",
            kind: "llm",
            fanOut: "items",
            produces: ["decision-record"],
          }),
          stage({
            id: "review",
            role: "code-reviewer",
            kind: "llm",
            needs: ["implement"],
            forEach: "implement",
            produces: ["decision-record"],
            onFailure: { rework: "implement", maxCycles: 3 },
          }),
        ],
      },
      { roles: ["product-researcher", "uat-simulator", "end-user", "software-engineer", "code-reviewer"], allowedPermissions: [] },
    );
    expect(compiled.ok).toBe(true);
    if (compiled.ok) {
      expect(compiled.edges).toContainEqual({ from: "uat-simulation", to: "uat-decision" });
      expect(simulationSatisfiesDecision(compiled.stages)).toBe(false);
      expect(compiled.stages.find((item) => item.id === "review")?.fanIn).toBe(true);
      expect(compiled.stages.find((item) => item.id === "review")?.maxCycles).toBe(3);
    }
  });

  it("[UNIT-CORE-COMPILE-002] [UNIT-CORE-COMPILE-003] [UNIT-CORE-COMPILE-004] [UNIT-CORE-COMPILE-005] rejects cycles, unknown roles, contradictions, and permissions", () => {
    const roles = ["a"];
    expect(compileWorkflow({ id: "cycle", stages: [stage({ id: "a", role: "a", kind: "command", gate: "g", needs: ["b"] }), stage({ id: "b", role: "a", kind: "command", gate: "g", needs: ["a"] })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    expect(compileWorkflow({ id: "missing", stages: [stage({ id: "a", role: "a", kind: "command", gate: "g", needs: ["missing"] })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    expect(compileWorkflow({ id: "role", stages: [stage({ id: "a", role: "ghost", kind: "command", gate: "g" })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    expect(compileWorkflow({ id: "both", stages: [stage({ id: "a", role: "a", kind: "command", gate: "g", required: true, unconditionalSkip: true })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    expect(
      compileWorkflow(
        {
          id: "disp",
          stages: [
            stage({ id: "a", role: "a", kind: "command", gate: "g", artifact: "patch", disposition: "pass" }),
            stage({ id: "b", role: "a", kind: "command", gate: "h", artifact: "patch", disposition: "fail" }),
          ],
        },
        { roles, allowedPermissions: [] },
      ).ok,
    ).toBe(false);
    expect(compileWorkflow({ id: "perm", stages: [stage({ id: "a", role: "a", kind: "command", gate: "g", permission: "network" })] }, { roles, allowedPermissions: ["read"] }).ok).toBe(false);
  });

  it("[UNIT-CORE-COMPILE-006] [UNIT-CORE-COMPILE-007] [UNIT-CORE-COMPILE-008] [UNIT-CORE-COMPILE-010] [UNIT-CORE-COMPILE-011] [UNIT-CORE-COMPILE-014] records bounded rework, skip, fan-in, and discovery", () => {
    const roles = ["a", "b"];
    const bounded = compileWorkflow(
      {
        id: "rework",
        stages: [
          stage({ id: "implement", role: "a", kind: "llm", produces: ["decision-record"] }),
          stage({ id: "review", role: "b", kind: "llm", needs: ["implement"], produces: ["decision-record"], onFailure: { rework: "implement" } }),
        ],
      },
      { roles, allowedPermissions: [] },
    );
    expect(bounded.ok && bounded.stages.find((item) => item.id === "review")?.maxCycles).toBe(3);
    const skipped = compileWorkflow(
      {
        id: "skip",
        stages: [
          stage({ id: "ux", role: "a", kind: "human", gate: "design", notApplicable: true }),
          stage({ id: "plan", role: "b", kind: "command", gate: "plan", needs: ["ux"] }),
        ],
      },
      { roles, allowedPermissions: [] },
    );
    expect(skipped.ok && skipped.stages.find((item) => item.id === "plan")?.satisfiableBySkipped).toEqual(["ux"]);
    expect(compileWorkflow({ id: "llm", stages: [stage({ id: "a", role: "a", kind: "llm", produces: ["notes"] })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    expect(compileWorkflow({ id: "llm-empty", stages: [stage({ id: "a", role: "a", kind: "llm" })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    expect(compileWorkflow({ id: "human", stages: [stage({ id: "a", role: "a", kind: "human" })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    expect(compileWorkflow({ id: "cmd", stages: [stage({ id: "a", role: "a", kind: "command" })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    const discovery = compileWorkflow(
      { id: "discovery-only", objective: "discovery-only", stages: [stage({ id: "discover", role: "a", kind: "integration" })] },
      { roles, allowedPermissions: ["read"] },
    );
    expect(discovery.ok).toBe(true);
    expect(compileWorkflow({ id: "bad-rework", stages: [stage({ id: "a", role: "a", kind: "command", gate: "g", onFailure: { rework: "missing" } })] }, { roles, allowedPermissions: [] }).ok).toBe(false);
    expect(compileWorkflow({ id: "role-from", stages: [stage({ id: "a", role: "ghost", roleFrom: "item.role", kind: "command", gate: "g" })] }, { roles, allowedPermissions: [] }).ok).toBe(true);
    expect(simulationSatisfiesDecision([])).toBe(false);
    expect(
      simulationSatisfiesDecision([
        { id: "uat-decision", kind: "human", fanIn: false, maxCycles: undefined, satisfiableBySkipped: [] },
      ]),
    ).toBe(false);
    const pretending = compileWorkflow(
      {
        id: "pretend",
        stages: [stage({ id: "uat-simulation", role: "a", kind: "command", gate: "g", notApplicable: true }), stage({ id: "uat-decision", role: "a", kind: "human", gate: "uat", needs: ["uat-simulation"] })],
      },
      { roles, allowedPermissions: [] },
    );
    expect(pretending.ok && simulationSatisfiesDecision(pretending.stages)).toBe(true);
  });

  it("[UNIT-CORE-PIN-002] [UNIT-CORE-PIN-004] copies the sprint pin and refuses a hot swap", () => {
    const created = fold(initialRun(), { name: "create", skillPin: "pin-2", workflowHash: "wf-2" });
    expect(created.run.skillPin).toBe("pin-2");
    expect(created.effects[0]?.type).toBe("RunCreated");
    const same = fold(created.run, { name: "hot_swap", skillPin: "pin-2", workflowHash: "wf-2" });
    expect(same.error).toBeUndefined();
    expect(fold(created.run, { name: "hot_swap", skillPin: "pin-9", workflowHash: "wf-2" }).error).toBe("hot_swap");
    expect(fold(created.run, { name: "hot_swap", skillPin: "pin-2", workflowHash: "wf-9" }).error).toBe("hot_swap");
    expect(fold(initialRun(), { name: "create" }).run.skillPin).toBe("pin-1");
    expect(fold(runIn("planning"), { name: "accept_plan", executable: false, decisionId: "plan" }).error).toBe("low_confidence");
    expect(fold(runIn("planning"), { name: "accept_plan", executable: false }).error).toBe("low_confidence");
    expect(fold(runIn("waiting_human"), { name: "answer" }).run.answers).toEqual([""]);
    const opened = fold(runIn("planning", { humanReviews: ["plan"] }), { name: "accept_plan", executable: false, decisionId: "plan" });
    expect(opened.effects).toEqual([]);
    expect(fold(runIn("paused", { resumeState: undefined }), { name: "resume" }).error).toBe("validation");
    const answered = fold(runIn("waiting_human"), { name: "answer", decisionId: "DEC-1" });
    expect(answered.run.status).toBe("running");
    expect(fold(runIn("waiting_human", { answers: ["DEC-1"] }), { name: "answer", decisionId: "DEC-1" }).error).toBe(
      "validation",
    );
    expect(fold(initialRun(), { name: "mark_gate" }).run.gatesPassed).toEqual(["gate"]);
    expect(fold(initialRun({ unknownKeys: ["x"] }), { name: "reconcile_unknown" }).run.unknownKeys).toEqual(["x"]);
  });

  it("[UNIT-CORE-RETRO-001] [UNIT-CORE-RETRO-002] [UNIT-CORE-RETRO-004] [UNIT-CORE-RETRO-005] [UNIT-CORE-RETRO-006] [UNIT-CORE-RETRO-007] [UNIT-CORE-PIN-001] pins only after agreement, confidence, and a passing eval", () => {
  const base = {
    participants: [
      { role: "owner", worked: true, position: "agree" as const },
      { role: "idle", worked: false, position: "object" as const },
    ],
    ownerAgrees: true,
    executing: true,
    evalPass: true,
    governance: false,
  };
  expect(evaluateRetro(base).pin).toBe(true);
  expect(evaluateRetro({ ...base, participants: [{ role: "owner", worked: true }] }).pin).toBe(false);
  expect(evaluateRetro({ ...base, participants: [{ role: "owner", worked: true, position: "object" }] }).human).toBe(true);
  expect(evaluateRetro({ ...base, participants: [{ role: "owner", worked: true, position: "abstain" }] }).error).toBe(
    "validation",
  );
  expect(evaluateRetro({ ...base, evalPass: false }).pin).toBe(false);
  expect(evaluateRetro({ ...base, executing: false }).human).toBe(true);
  expect(evaluateRetro({ ...base, ownerAgrees: false }).human).toBe(true);
  expect(evaluateRetro({ ...base, governance: true }).human).toBe(true);
  expect(evaluateRetro({ ...base, participants: [{ role: "reviewer", worked: true, position: "agree" }] }).pin).toBe(true);
});

it("[UNIT-CORE-S16-001] [E2E-M4-STAGING] blocks an unknown deploy and rolls back to the previous artifact", () => {
  expect(stageRelease({ known: false, artifactId: "new", production: false }).error).toBe("unknown");
  expect(stageRelease({ known: true, artifactId: "new", previousArtifactId: "old", production: false }).rollbackTo).toBe(
    "old",
  );
  expect(stageRelease({ known: true, artifactId: "new", production: true }).error).toBe("unauthorized");
  expect(stageRelease({ known: true, artifactId: "new", production: true, approver: "ada" }).ok).toBe(true);
  expect(stageRelease({ known: true, artifactId: "new", production: false }).rollbackTo).toBeUndefined();
});

it("[UNIT-CORE-FINDING-001] [UNIT-CORE-GATE-STATUS-001] closes a finding only with evidence or a human", () => {
    expect(closeFinding({ executing: false, human: false, authorSummary: true })).toBe(false);
    expect(closeFinding({ executing: true, human: false, authorSummary: true })).toBe(true);
    expect(closeFinding({ executing: false, human: true, authorSummary: false })).toBe(true);
    expect(closeFinding({ executing: false, human: false, authorSummary: false })).toBe(false);
  });

  it("[PROP-FOLD-001] [PROP-ILLEGAL-001] [PROP-IDEM-001] [PROP-CACHE-001] [PROP-CACHE-002] [PROP-CACHE-003] keeps fold, replay, and cache keys stable", () => {
    fc.assert(
      fc.property(fc.constantFrom(...states), fc.constantFrom(...commands), (status, name) => {
        const run = runIn(status);
        expect(fold(run, { name, executable: true })).toEqual(fold(run, { name, executable: true }));
      }),
      { numRuns: 20 },
    );
    let run = initialRun({ status: "completed" });
    for (const name of ["start_planning", "pause", "complete"]) {
      const next = fold(run, { name });
      expect(next.run).toBe(run);
      run = next.run;
    }
    const once = replay([], { type: "dispatch", key: "same" });
    expect(replay(once, { type: "dispatch", key: "same" })).toBe(once);
    expect(replay(once, { type: "dispatch", key: "other" })).toHaveLength(2);
    expect(replay(once, { type: "dispatch" })).toHaveLength(2);
    const base = { workflowVersion: "1", skillPin: "pin", requirementRevision: "r", artifactHashes: ["h"], roleId: "dev" };
    expect(cacheKey(base)).toBe(cacheKey({ ...base }));
    expect(cacheKey({ ...base, skillPin: "next" })).not.toBe(cacheKey(base));
    const key = cacheKey(base);
    const first = fold(initialRun(), { name: "dispatch", key: "llm", kind: "llm", cacheKey: key });
    expect(first.effects).toHaveLength(1);
    expect(fold(first.run, { name: "dispatch", key: "llm", kind: "llm", cacheKey: key }).effects).toEqual([]);
    expect(fold(initialRun(), { name: "dispatch", key: "llm", kind: "llm" }).effects).toHaveLength(1);
    expect(fold(initialRun({ status: "running" }), { name: "dispatch", kind: "other" }).effects[0]?.key).toBe("effect");
  });

  it("[PROP-CONFIG-001] [PROP-CONFIG-002] [PROP-SECRET-001] merges policy deterministically and redacts secrets", () => {
    const layers = [{ skillBody: "package", tier: "R1" as const }, { skillBody: "project" }];
    expect(evaluatePolicy(layers)).toEqual(evaluatePolicy(layers));
    expect(evaluatePolicy([layers[0]!]).ok).toBe(true);
    const pairwise = evaluatePolicy([{ skillBody: "package" }, { skillBody: "project" }]);
    expect(pairwise).toEqual(evaluatePolicy([{ skillBody: "package" }, { skillBody: "project" }]));
    expect(evaluatePolicy([{ confidenceRequired: "low" }]).ok).toBe(false);
    const secrets = readFileSync(path.resolve(import.meta.dirname, "../../../tests/fixtures/FX-SECRET-SHAPED/secrets.txt"), "utf8")
      .split("\n")
      .filter(Boolean);
    const leaked = fold(runIn("planning"), { name: "wait_human", decisionId: secrets[0] ?? "" });
    const rendered = JSON.stringify(redactValue({ line: secrets.join(" "), payload: leaked.effects }, secrets));
    for (const secret of secrets) expect(rendered).not.toContain(secret);
  });

  it("[UNIT-CORE-ROUTE-001] assigns a model per role and keeps command tasks off the catalog", () => {
    const profile: ProviderProfile = {
      default: "cursor",
      defaultModel: "cursor-standard",
      enabled: ["cursor", "claude-code", "codex", "cheap"],
      models: {
        "a-low": { provider: "cursor", tier: "low" },
        "b-low": { provider: "cursor", tier: "low" },
        "cursor-standard": { provider: "cursor", tier: "standard" },
        "cheap-low": { provider: "cheap", tier: "low" },
        "claude-standard": { provider: "claude-code", tier: "standard" },
        "claude-high": { provider: "claude-code", tier: "high" },
        "codex-high": { provider: "codex", tier: "high" },
      },
      routing: {
        "software-engineer": "cursor",
        "senior-software-engineer": "a-low",
        architect: { provider: "claude-code", model: "claude-high" },
        "code-reviewer": { provider: "claude-code", model: "claude-standard" },
      },
      fallback: {
        enabled: true,
        allowed: ["ghost", "codex", "cursor", "claude-code", "cheap"],
        requireSameDataPolicy: true,
      },
    };
    const llm = (role: string, extra: Record<string, unknown> = {}) =>
      resolveRoute({ role, kind: "llm", profile, ...extra });

    expect(llm("product-manager")).toEqual({
      ok: true,
      route: { provider: "cursor", model: "cursor-standard", tier: "standard" },
    });
    expect(llm("senior-software-engineer")).toEqual({
      ok: true,
      route: { provider: "cursor", model: "a-low", tier: "low" },
    });
    expect(llm("software-engineer")).toEqual({
      ok: true,
      route: { provider: "cursor", model: "a-low", tier: "low" },
    });
    expect(
      llm("reversed", {
        profile: {
          ...profile,
          models: {
            "b-low": { provider: "cursor", tier: "low" },
            "a-low": { provider: "cursor", tier: "low" },
            "cursor-standard": { provider: "cursor", tier: "standard" },
          },
          routing: { reversed: "cursor" },
        },
      }),
    ).toEqual({ ok: true, route: { provider: "cursor", model: "a-low", tier: "low" } });
    expect(llm("architect")).toEqual({
      ok: true,
      route: { provider: "claude-code", model: "claude-high", tier: "high" },
    });
    expect(llm("empty-provider", { profile: { ...profile, routing: { "empty-provider": "empty" }, enabled: [...profile.enabled, "empty"] } })).toEqual({
      ok: false,
      error: "model_unassigned",
    });
    expect(llm("codex-role", { profile: { ...profile, routing: { "codex-role": "codex" } } })).toEqual({
      ok: false,
      error: "high_tier_requires_explicit_model",
    });
    expect(llm("missing", { profile: { ...profile, routing: { missing: "no-such-model" } } })).toEqual({
      ok: false,
      error: "unknown_model",
    });
    expect(
      llm("writer", { profile: { ...profile, routing: { writer: { provider: "cursor", model: "claude-standard" } } } }),
    ).toEqual({ ok: false, error: "unknown_model" });
    expect(
      llm("writer", { profile: { ...profile, routing: { writer: { provider: "cursor", model: "missing" } } } }),
    ).toEqual({ ok: false, error: "unknown_model" });
    expect(llm("writer", { profile: { ...profile, models: { ...profile.models, "ghost-low": { provider: "ghost", tier: "low" } }, routing: { writer: "ghost-low" } } })).toEqual({
      ok: false,
      error: "disabled_provider",
    });
    expect(
      llm("writer", {
        profile: {
          ...profile,
          models: { ...profile.models, "ghost-low": { provider: "ghost", tier: "low" } },
          routing: { writer: { provider: "ghost", model: "ghost-low" } },
        },
      }),
    ).toEqual({ ok: false, error: "disabled_provider" });
    expect(llm("writer", { profile: { ...profile, enabled: ["claude-code"], routing: {} } })).toEqual({
      ok: false,
      error: "disabled_provider",
    });
    expect(llm("writer", { profile: { ...profile, defaultModel: undefined } })).toEqual({
      ok: false,
      error: "unknown_model",
    });
    expect(llm("writer", { profile: { ...profile, defaultModel: "missing" } })).toEqual({
      ok: false,
      error: "unknown_model",
    });
    expect(
      llm("writer", {
        profile: {
          default: "cursor",
          defaultModel: "only-high",
          enabled: ["cursor"],
          models: { "only-high": { provider: "cursor", tier: "high" } },
        },
      }),
    ).toEqual({ ok: false, error: "high_default" });

    for (const kind of ["command", "human", "integration"] as const) {
      const resolved = resolveRoute({ role: "code-reviewer", kind, profile });
      expect(resolved.ok).toBe(true);
      if (resolved.ok) expect(resolved.route).toEqual({});
    }

    expect(
      llm("code-reviewer", { requireIndependentReview: true, authorRole: "senior-software-engineer" }).ok,
    ).toBe(true);
    expect(
      llm("code-reviewer", {
        requireIndependentReview: true,
        authorRole: "senior-software-engineer",
        profile: {
          ...profile,
          routing: { ...profile.routing, "code-reviewer": "a-low", "senior-software-engineer": "a-low" },
        },
      }),
    ).toEqual({ ok: false, error: "independent_model" });
    expect(
      llm("code-reviewer", {
        requireIndependentReview: true,
        authorRole: "senior-software-engineer",
        profile: {
          ...profile,
          routing: {
            "code-reviewer": "cursor-standard",
            "senior-software-engineer": "a-low",
          },
        },
      }).ok,
    ).toBe(true);
    expect(llm("code-reviewer", { requireIndependentReview: true })).toEqual({
      ok: false,
      error: "independent_model",
    });
    expect(
      llm("code-reviewer", {
        requireIndependentReview: true,
        authorRole: "senior-software-engineer",
        profile: { ...profile, routing: { ...profile.routing, "senior-software-engineer": "nope" } },
      }),
    ).toEqual({ ok: false, error: "unknown_model" });
    expect(
      llm("code-reviewer", {
        requireIndependentReview: false,
        authorRole: "senior-software-engineer",
        profile: { ...profile, routing: { "code-reviewer": "a-low", "senior-software-engineer": "a-low" } },
      }).ok,
    ).toBe(true);
    expect(
      llm("software-engineer", { requireIndependentReview: true, authorRole: "software-engineer" }).ok,
    ).toBe(true);

    expect(llm("code-reviewer", { available: false })).toEqual({ ok: false, error: "reviewer_fallback" });
    expect(llm("software-engineer", { available: false })).toEqual({
      ok: true,
      route: { provider: "cheap", model: "cheap-low", tier: "low" },
    });
    expect(
      llm("software-engineer", {
        available: false,
        profile: { ...profile, fallback: { enabled: false, allowed: ["cheap"], requireSameDataPolicy: true } },
      }),
    ).toEqual({ ok: false, error: "unavailable" });
    expect(llm("software-engineer", { available: false, profile: { ...profile, fallback: undefined } })).toEqual({
      ok: false,
      error: "unavailable",
    });
    expect(
      llm("software-engineer", {
        available: false,
        profile: { ...profile, fallback: { enabled: true, allowed: ["ghost", "codex", "cursor"], requireSameDataPolicy: true } },
      }),
    ).toEqual({ ok: false, error: "unavailable" });

    const bare = {
      default: "cursor",
      enabled: ["cursor", "claude-code"],
      routing: { "software-engineer": "cursor", "code-reviewer": "cursor" },
      fallback: { enabled: true, allowed: ["ghost", "cursor", "claude-code"], requireSameDataPolicy: true },
    } satisfies ProviderProfile;
    expect(resolveRoute({ role: "software-engineer", kind: "llm", profile: bare })).toEqual({
      ok: true,
      route: { provider: "cursor" },
    });
    expect(resolveRoute({ role: "product-manager", kind: "llm", profile: bare })).toEqual({
      ok: true,
      route: { provider: "cursor" },
    });
    expect(
      resolveRoute({
        role: "software-engineer",
        kind: "llm",
        profile: bare,
        available: false,
      }),
    ).toEqual({ ok: true, route: { provider: "claude-code" } });
    expect(
      resolveRoute({
        role: "code-reviewer",
        kind: "llm",
        profile: { ...bare, routing: { "code-reviewer": { provider: "claude-code", model: "claude-standard" } } },
      }),
    ).toEqual({ ok: false, error: "unknown_model" });
    expect(
      resolveRoute({
        role: "software-engineer",
        kind: "llm",
        profile: { ...bare, routing: { "software-engineer": "ghost" } },
      }),
    ).toEqual({ ok: false, error: "disabled_provider" });
    expect(
      resolveRoute({
        role: "code-reviewer",
        kind: "llm",
        profile: bare,
        requireIndependentReview: true,
        authorRole: "software-engineer",
      }),
    ).toEqual({ ok: false, error: "independent_model" });
    expect(
      resolveRoute({
        role: "code-reviewer",
        kind: "llm",
        profile: { ...bare, routing: { "code-reviewer": "claude-code", "software-engineer": "cursor" } },
        requireIndependentReview: true,
        authorRole: "software-engineer",
      }).ok,
    ).toBe(true);
    expect(
      resolveRoute({
        role: "software-engineer",
        kind: "llm",
        profile: {
          ...bare,
          fallback: { enabled: false, allowed: ["claude-code"], requireSameDataPolicy: true },
        },
        available: false,
      }),
    ).toEqual({ ok: false, error: "unavailable" });
    expect(
      resolveRoute({
        role: "software-engineer",
        kind: "llm",
        profile: {
          ...bare,
          fallback: { enabled: true, allowed: ["ghost", "cursor"], requireSameDataPolicy: true },
        },
        available: false,
      }),
    ).toEqual({ ok: false, error: "unavailable" });

    const stamped = fold(initialRun(), {
      name: "dispatch",
      key: "llm-1",
      kind: "llm",
      provider: "cursor",
      model: "a-low",
      tier: "low",
    });
    expect(stamped.effects[0]).toMatchObject({ provider: "cursor", model: "a-low", tier: "low" });
    const plain = fold(initialRun(), { name: "dispatch", key: "llm-2", kind: "llm" });
    expect(plain.effects[0]?.provider).toBeUndefined();
    expect(plain.effects[0]?.model).toBeUndefined();
    expect(plain.effects[0]?.tier).toBeUndefined();
    const command = fold(initialRun(), {
      name: "dispatch",
      key: "gate",
      kind: "command",
      provider: "cursor",
      model: "a-low",
      tier: "low",
    });
    expect(command.effects[0]?.provider).toBeUndefined();
    expect(command.effects[0]?.model).toBeUndefined();
    expect(command.effects[0]?.tier).toBeUndefined();
  });
});

function policyError(layers: Parameters<typeof evaluatePolicy>[0]): string | undefined {
  const result = evaluatePolicy(layers);
  return result.ok ? undefined : result.error;
}

function RUBRIC_FALSE(target: typeof rubric, mask: number): void {
  const keys = Object.keys(target) as Array<keyof typeof rubric>;
  keys.forEach((key, index) => {
    target[key] = (mask & (1 << index)) !== 0;
  });
}
