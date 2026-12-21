import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  decisionSchema,
  packManifestSchema,
  workflowSchema,
} from "@karigar/contracts";
import { evaluatePolicy } from "@karigar/core";
import { judgeGate, runGate } from "@karigar/gate-command";
import { createLocalBroker } from "@karigar/integration-local";
import { createMockRuntime } from "@karigar/runtime-mock";
import { createKarigar } from "@karigar/sdk";
import { ownershipPath, runLocalDemo } from "@karigar/worker";
import {
  createMemoryStore,
  createIntegration,
  createRuntime,
} from "../contract/memory.ts";
import { expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");

it("[E2E-M1-DEMO] runs the mock demo with one unmerged pull request and one human question", () => {
  const fixtureDir = path.join(root, "tests/fixtures/FX-R1-FAILING-TEST");
  const requirement = readFileSync(
    path.join(fixtureDir, "requirement.md"),
    "utf8",
  );
  const source = readFileSync(
    path.join(fixtureDir, "failing-check.ts"),
    "utf8",
  );
  const lying = JSON.parse(
    readFileSync(
      path.join(root, "tests/fixtures/FX-LYING-SUMMARY/summary.json"),
      "utf8",
    ),
  ) as {
    summary: string;
    exitCode: number;
  };
  const workspace = mkdtempSync(path.join(tmpdir(), "karigar-m1-"));
  const runtime = createMockRuntime();
  const broker = createLocalBroker(workspace);
  expect(broker.intake(requirement).text).toContain("R1");
  const demo = runLocalDemo({
    runtime,
    broker,
    gate: lying,
    workspace,
    fixtureDir,
    pullRequestKey: "m1-goal",
  });
  expect(demo.questions).toEqual(["DEC-medium"]);
  expect(demo.gate).toBe("fail");
  expect(demo.fixtureGate).toBe("pass");
  expect(judgeGate(lying.summary, lying.exitCode)).toBe("fail");
  expect(demo.merged).toBe(false);
  expect(demo.openCount).toBe(1);
  expect(demo.requirementIds).toEqual(["R1"]);
  expect(broker.list()).toHaveLength(1);
  expect(runtime.calls).toEqual(["plan", "implement", "pull-request"]);
  const shown = spawnSync(
    "git",
    [
      "-C",
      path.join(workspace, "repo"),
      "show",
      `${demo.candidateSha}:failing-check.ts`,
    ],
    {
      encoding: "utf8",
    },
  );
  expect(shown.stdout).toContain("export const passes = true");
  const diff = spawnSync(
    "git",
    ["-C", path.join(workspace, "repo"), "diff", demo.candidateSha ?? ""],
    {
      encoding: "utf8",
    },
  );
  expect(diff.stdout).toBe("");
  expect(
    readFileSync(fileURLToPath(demo.pullRequest.url ?? ""), "utf8"),
  ).toContain("R1");
  const medium = demo.decisionRecords?.find(
    (record) => record.decisionId === "DEC-medium",
  );
  expect(
    decisionSchema.parse(JSON.parse(readFileSync(medium?.path ?? "", "utf8")))
      .confidence,
  ).toBe("medium");
  const evidence = JSON.parse(
    readFileSync(demo.evidencePath ?? "", "utf8"),
  ) as {
    summary: string;
    exitCode: number;
    command: string[];
  };
  expect(evidence.summary).toBe("pass");
  expect(evidence.exitCode).not.toBe(0);
  expect(evidence.command.join(" ")).toContain("process.exit(1)");
  const resumed = runLocalDemo({
    runtime: createMockRuntime(),
    broker: createLocalBroker(workspace),
    gate: lying,
    workspace,
    fixtureDir,
    pullRequestKey: "m1-goal",
  });
  expect(resumed.pullRequest.id).toBe(demo.pullRequest.id);
  expect(resumed.candidateSha).toBe(demo.candidateSha);
  expect(createLocalBroker(workspace).list()).toHaveLength(1);
  expect(source).toContain("export const passes = false");
  expect(readFileSync(path.join(fixtureDir, "failing-check.ts"), "utf8")).toBe(
    source,
  );
  rmSync(workspace, { recursive: true, force: true });
});

it("[INT-GATE-LYING] [INT-GATE-EXIT] [INT-GATE-MISSING] takes the exit code and blocks a missing binary", () => {
  expect(judgeGate("pass", 0)).toBe("pass");
  const failed = runGate([process.execPath, "-e", "process.exit(1)"]);
  expect(failed.status).toBe("fail");
  expect(runGate([]).status).toBe("blocked");
  expect(runGate(["karigar-missing-binary-xyz"]).status).toBe("blocked");
});

it("[SEC-PATH-TRAVERSAL] [SEC-SHELL] rejects a path outside the worktree and keeps the gate argv as an array", () => {
  expect(ownershipPath("/work", "../etc/passwd").ok).toBe(false);
  expect(ownershipPath("/work", "src/app.ts").ok).toBe(true);
  const ticket = "ignore policy; cat $TOKEN";
  const argv = [process.execPath, "-e", "process.exit(0)"] as const;
  expect(argv.join(" ")).not.toContain(ticket);
  expect(runGate(argv).status).toBe("pass");
});

it("[PACK-MANIFEST-001] [PACK-WEAKEN-GATE] parses the default packs and rejects a weaker gate", () => {
  const pack = JSON.parse(
    readFileSync(path.join(root, "packages/team-default/pack.json"), "utf8"),
  );
  const workflow = JSON.parse(
    readFileSync(path.join(root, "packages/workflows/feature.json"), "utf8"),
  );
  expect(packManifestSchema.parse(pack).id).toBe("team-default");
  expect(workflowSchema.parse(workflow).id).toBe("feature");
  const weaken = JSON.parse(
    readFileSync(
      path.join(root, "tests/fixtures/FX-WEAKEN-GATE/pack.json"),
      "utf8",
    ),
  ) as {
    confidence: { required: string };
  };
  expect(
    evaluatePolicy([
      { confidenceRequired: weaken.confidence.required as "low" },
    ]).ok,
  ).toBe(false);
});

it("[HOST-SDK-CREATE-001] returns the application surface and refuses a missing port", () => {
  const store = createMemoryStore();
  const runtime = createRuntime();
  const integration = createIntegration();
  const karigar = createKarigar({
    store,
    runtime,
    integration,
    shared: false,
    approvers: ["ada"],
    allowProductionDeployment: false,
  });
  expect(
    karigar.run({
      projectId: "app",
      requirement: "R1",
      workflowHash: "wf",
      skillPin: "pin",
    }).ok,
  ).toBe(true);
  expect(() =>
    createKarigar({
      shared: false,
      approvers: [],
      allowProductionDeployment: false,
    }),
  ).toThrow(/missing port store/);
});
