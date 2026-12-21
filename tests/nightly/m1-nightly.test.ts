import { evaluateConfidence, fold, initialRun } from "@karigar/core";
import { createLocalBroker } from "@karigar/integration-local";
import { createMockRuntime } from "@karigar/runtime-mock";
import { runLocalDemo } from "@karigar/worker";
import { expect, it } from "vitest";

const rubric = {
  requirementUnambiguous: true,
  evidencePresent: true,
  noConflictingFinding: true,
  insideRoleAuthority: true,
  schemaValid: true,
};

it("[MUT-CORE-FOLD] keeps the fold and the confidence cell stable on the nightly lane", () => {
  const run = initialRun({ status: "running" });
  expect(fold(run, { name: "cancel" }).run.status).toBe("canceling");
  expect(fold(fold(run, { name: "cancel" }).run, { name: "reconciled" }).run.status).toBe("canceled");
  expect(
    evaluateConfidence({
      decisionId: "DEC-1",
      confidence: "high",
      rubric,
      policyAllows: true,
      humanRequired: false,
      klass: "delegable",
      effects: [{ type: "write" }],
    }).execute,
  ).toBe(true);
  expect(
    evaluateConfidence({
      decisionId: "DEC-1",
      confidence: "high",
      rubric,
      policyAllows: true,
      humanRequired: false,
      klass: "production",
    }).execute,
  ).toBe(false);
});

it("[CHAOS-KILL-MID-PR] resumes to the same pull request", () => {
  const broker = createLocalBroker();
  const runtime = createMockRuntime();
  const demo = runLocalDemo({ runtime, broker, gate: { summary: "pass", exitCode: 1 } });
  expect(demo.openCount).toBe(1);
  expect(broker.list()).toHaveLength(1);
});
