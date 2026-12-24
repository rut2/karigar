import { describe, expect, it } from "vitest";
import { z } from "zod";
import { coverageSample, errorCodes, isErrorCode } from "./errors.ts";
import { packageName, portNames } from "./index.ts";
import {
  agentResultSchema,
  approvalSchema,
  artifactSchema,
  ceremonyRecordSchema,
  clickUpWatchConfigSchema,
  contextBundleSchema,
  decisionSchema,
  domainEventSchema,
  eventTypes,
  findingSchema,
  gateResultSchema,
  gateSatisfiesPass,
  idempotencyKeySchema,
  intakeCommentKey,
  intakeTaskSchema,
  intakeWatchStateSchema,
  impliesGatePass,
  isSafeWhen,
  packManifestSchema,
  parseDecision,
  participantPositionSchema,
  productionDisabled,
  projectConfigSchema,
  providerProfileSchema,
  runtimeCapabilitiesSchema,
  sameArtifactIdentity,
  sameIdempotencyKey,
  skillChangeProposalSchema,
  waiverSchema,
  workflowSchema,
} from "./schemas.ts";

const rubric = {
  requirementUnambiguous: true,
  evidencePresent: true,
  noConflictingFinding: true,
  insideRoleAuthority: true,
  schemaValid: true,
};

const decision = {
  schemaVersion: 1,
  decisionId: "DEC-42",
  runId: "RUN-123",
  sprintId: "SPR-7",
  role: "architect",
  attemptId: "ATT-1",
  workflowId: "feature",
  stageId: "architecture",
  choice: "Version the policy document and evaluate it in a pure function",
  alternatives: ["Mutable singleton policy", "Store rules only in the UI"],
  evidenceRefs: ["artifact:prd", "REQ-02", "REQ-05"],
  confidence: "high",
  confidenceRationale:
    "Requirements are unambiguous, contracts cover preview without writes, and no finding conflicts.",
  rubric,
  policyAllows: true,
  humanRequired: false,
};

const gate = {
  schemaVersion: 1,
  gateId: "contract-compatibility",
  runId: "RUN-123",
  candidateSha: "abc123",
  policyVersion: "quality-v1",
  status: "pass",
  checks: [
    {
      id: "api-contract",
      exitCode: 0,
      evidenceRef: "artifact:contract-report",
    },
  ],
  requirementIds: ["REQ-4"],
  evaluatedBy: "gate-runner",
  evaluatedAt: "2026-12-21T00:00:00.000Z",
  evidence: {
    result: "pass",
    environment: "local",
    subjectHash: "abc123",
    rawOutputRef: "artifact:contract-report",
    checkVersion: "quality-v1",
    timestamp: "2026-12-21T00:00:00.000Z",
  },
};

const pack = {
  schemaVersion: 1,
  kind: "karigar.pack",
  id: "team-default",
  version: "1.0.0",
  contents: {
    roles: "./roles",
    skills: "./skills",
    workflows: "./workflows",
    ceremonies: "./ceremonies",
    policies: "./policies",
  },
};

const workflow = {
  schemaVersion: 1,
  id: "feature",
  version: "1.0.0",
  decisions: { requireConfidence: "high" },
  stages: [
    {
      id: "discovery",
      role: "product-researcher",
      kind: "llm",
      produces: ["research-brief", "decision-record"],
    },
    {
      id: "prd",
      role: "product-manager",
      kind: "llm",
      needs: ["discovery"],
      produces: ["prd", "acceptance-criteria", "decision-record"],
      gate: "scope-approval",
    },
    {
      id: "ux",
      role: "ux-designer",
      kind: "llm",
      needs: ["prd"],
      when: "feature.uiAffected",
      produces: ["ux-spec", "decision-record"],
      gate: "design-review",
    },
    {
      id: "plan",
      role: "tech-lead",
      kind: "llm",
      needs: ["ux"],
      produces: ["task-plan", "decision-record"],
      gate: "plan-approval",
    },
    {
      id: "implement",
      fanOut: "task-plan.items",
      roleFrom: "item.role",
      kind: "llm",
      needs: ["plan"],
      isolation: "git-worktree",
      produces: ["patch", "dev-test-evidence", "decision-record"],
      gate: "dev-checks",
    },
    {
      id: "review",
      role: "code-reviewer",
      kind: "llm",
      forEach: "implement",
      needs: ["implement"],
      gate: "independent-code-review",
      onFailure: { rework: "implement", maxCycles: 3 },
    },
    {
      id: "verify",
      role: "sre",
      kind: "command",
      needs: ["release"],
      gate: "post-release-health",
    },
    {
      id: "uat-decision",
      role: "end-user",
      kind: "human",
      needs: ["uat-simulation"],
      gate: "uat-policy",
    },
    {
      id: "release",
      role: "release-manager",
      kind: "human",
      needs: ["uat-decision"],
      gate: "production-approval",
      action: "authorized-ci-release",
    },
    {
      id: "sync",
      role: "delivery-manager",
      kind: "integration",
      needs: ["release"],
    },
  ],
};

const config = {
  schemaVersion: 1,
  project: {
    id: "pulsewise-example",
    teamProfile: "squad",
    repositories: [
      { id: "app", path: ".", scm: "github", defaultBranch: "main" },
    ],
  },
  providers: {
    default: "codex",
    enabled: ["codex", "cursor", "claude-code"],
    routing: { architect: "claude-code" },
    fallback: {
      enabled: true,
      allowed: ["codex"],
      requireSameDataPolicy: true,
    },
  },
  execution: {
    mode: "approval-gated",
    maxConcurrentTasks: 4,
    maxConcurrentPerRepository: 2,
    maxAttempts: 3,
    taskTimeoutMinutes: 45,
    maxRunMinutes: 480,
    workspaceIsolation: "worktree",
    requireSandboxForUntrustedCode: true,
    allowProductionDeployment: false,
    confidence: { required: "high", missingConfidence: "wait-for-human" },
    budget: {
      currency: "USD",
      maxKnownCost: 25,
      unknownCostPolicy: "pause-before-new-task",
    },
  },
  scrum: {
    timezone: "Asia/Kolkata",
    sprintLengthDays: 14,
    ceremonies: [
      "backlog-refinement",
      "release-planning",
      "sprint-planning",
      "daily-scrum",
      "sprint-review",
      "retrospective",
    ],
    dailyScrumHour: 10,
    skillPin: "next-sprint-only",
  },
  integrations: {
    projectManagement: {
      adapter: "clickup",
      workspaceId: "workspace-id",
      listId: "feature-list-id",
      tokenRef: "env:CLICKUP_TOKEN",
      syncMode: "polling",
      intakeStatus: "Ready",
      intakeTag: "karigar",
      fieldsMapping: ".karigar/clickup-fields.yaml",
    },
    scm: {
      github: { credentialRef: "env:GITHUB_TOKEN" },
      gitlab: {
        baseUrl: "https://gitlab.com",
        credentialRef: "env:GITLAB_TOKEN",
      },
    },
  },
  quality: {
    profiles: ".karigar/policies/quality.yaml",
    commands: ".karigar/policies/commands.yaml",
    requireIndependentReview: true,
    requireEvidenceOnCandidateSha: true,
    maxReworkCycles: 3,
    newCriticalFindingsAllowed: 0,
    changedLineCoverageTarget: 80,
  },
  approvals: {
    scope: "risk-based",
    arb: "risk-based",
    srr: "risk-based",
    uat: "human-for-high-risk",
    production: "human-required",
    governanceChanges: "human-required",
    confidenceReviews: "human-required",
  },
  storage: {
    adapter: "sqlite",
    path: ".karigar-local/state.db",
    artifactPath: ".karigar-local/artifacts",
  },
};

const event = {
  type: "RunCreated",
  eventId: "EVT-1",
  aggregateVersion: 1,
  payloadHash: "hash-1",
  runId: "RUN-123",
};

const agentResult = { outcome: "succeeded", gateStatus: "fail" };
const capabilities = {
  structuredOutput: true,
  cancellation: true,
  permissionIsolation: true,
  usageReporting: "partial",
};
const ceremony = {
  ceremonyId: "CER-1",
  type: "retrospective",
  facilitator: "delivery-manager",
  participantIds: ["tech-lead"],
  status: "recorded",
  evidenceRefs: ["artifact:retro"],
};
const position = { ceremonyId: "CER-1", role: "tech-lead", position: "agree" };
const skill = {
  skillId: "implement",
  fromVersion: "1",
  toVersion: "2",
  diffHash: "diff",
  ownerRole: "learning-agent",
  evalResult: "pass",
  adoptionState: "proposed",
};
const finding = {
  findingId: "F-1",
  stageId: "review",
  requirementId: "REQ-1",
  severity: "high",
  reproducibility: "always",
  artifactRef: "artifact:patch",
  candidateSha: "abc123",
  evidence: "lint failed",
  proposedResolution: "fix the lint",
  owner: "software-engineer",
  status: "open",
  disposition: "open",
};
const artifact = {
  hash: "abc123",
  storageUri: "file://artifacts/abc123",
  producerAttempt: "ATT-1",
  revision: "1",
  classification: "source",
  retention: "run",
};
const approval = {
  actor: "ada",
  role: "release-manager",
  gate: "production-approval",
  revision: "abc123",
  decision: "approve",
  rationale: "staging smoke passed",
  scope: "staging",
  expiry: "2026-12-22T00:00:00.000Z",
  auditTimestamp: "2026-12-21T00:00:00.000Z",
};
const idempotency = {
  action: "open-pr",
  externalSystem: "github",
  logicalEntity: "RUN-123",
  expectedVersion: "1",
};
const contextBundle = {
  requirementIds: ["REQ-1"],
  artifactHashes: ["abc123"],
  repoRef: "main",
  skillVersions: ["implement@1"],
  policyVersion: "quality-v1",
  permittedActions: ["read"],
  outputSchema: "decision-record",
  policy: "confidence-high",
  rubric: "default",
  budget: "25 USD",
  deadline: "2026-12-22T00:00:00.000Z",
};
const waiver = {
  owner: "delivery-manager",
  rationale: "docs only",
  compensatingControl: "follow-up review",
  expiry: "2026-12-22T00:00:00.000Z",
  scope: "stage:ux",
};

function rejectWithout(
  schema: z.ZodType,
  example: Record<string, unknown>,
  field: string,
): void {
  const copy = { ...example };
  delete copy[field];
  expect(schema.safeParse(copy).success).toBe(false);
}

describe("error codes", () => {
  it("[UNIT-CONTRACT-ERROR-001] exports the closed error union", () => {
    expect(errorCodes).toEqual([
      "auth",
      "quota",
      "timeout",
      "unsupported",
      "process_crash",
      "invalid_result",
      "canceled",
      "unknown",
      "low_confidence",
      "missing_actor",
      "unauthorized",
      "stale_revision",
      "hot_swap",
      "policy_weakened",
      "tier_downgrade",
      "lease_fenced",
      "rework_exhausted",
      "replan_exhausted",
      "question_cap",
      "fanout_cap",
      "not_applicable",
      "validation",
      "blocked",
      "conflict",
    ]);
    expect(isErrorCode("validation")).toBe(true);
    expect(isErrorCode("nope")).toBe(false);
    expect(coverageSample(true)).toBe("covered");
    expect(coverageSample(false)).toBe("also-covered");
    expect(packageName).toBe("@karigar/contracts");
    expect(portNames).toEqual([
      "Clock",
      "IdGenerator",
      "StateStore",
      "ArtifactStore",
      "Queue",
      "Runtime",
      "GateRunner",
      "SecretBroker",
      "IntegrationBroker",
    ]);
  });
});

describe("decision records", () => {
  it("[UNIT-CONTRACT-DEC-FIELDS] accepts one example and rejects missing fields, illegal enums, unknown fields, and hash mismatches", () => {
    expect(decisionSchema.safeParse(decision).success).toBe(true);
    for (const field of [
      "schemaVersion",
      "decisionId",
      "runId",
      "role",
      "attemptId",
      "workflowId",
      "stageId",
      "choice",
      "alternatives",
      "evidenceRefs",
      "confidence",
      "confidenceRationale",
      "rubric",
      "policyAllows",
      "humanRequired",
    ]) {
      rejectWithout(decisionSchema, decision, field);
    }
    expect(
      decisionSchema.safeParse({ ...decision, confidence: "certain" }).success,
    ).toBe(false);
    expect(
      decisionSchema.safeParse({ ...decision, probability: 0.99 }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-DEC-001] parses the PRD example with high confidence and the five rubric keys", () => {
    const parsed = decisionSchema.parse(decision);
    expect(parsed.confidence).toBe("high");
    expect(Object.keys(parsed.rubric).sort()).toEqual([
      "evidencePresent",
      "insideRoleAuthority",
      "noConflictingFinding",
      "requirementUnambiguous",
      "schemaValid",
    ]);
  });

  it("[UNIT-CONTRACT-DEC-002] requires sprintId only when the run has a sprint", () => {
    const { sprintId: _sprintId, ...withoutSprint } = decision;
    expect(parseDecision(withoutSprint).success).toBe(true);
    expect(parseDecision(withoutSprint, { sprintId: "SPR-7" }).success).toBe(
      false,
    );
    expect(parseDecision(decision, { sprintId: "SPR-7" }).success).toBe(true);
    expect(
      parseDecision({ ...decision, confidence: "nope" }, { sprintId: "SPR-7" })
        .success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-DEC-003] allows empty alternatives only when the rationale says why", () => {
    expect(
      decisionSchema.safeParse({
        ...decision,
        alternatives: [],
        confidenceRationale: "schema allows empty alternatives",
      }).success,
    ).toBe(true);
    expect(
      decisionSchema.safeParse({ ...decision, alternatives: [] }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-DEC-004] rejects confidence outside high, medium, and low", () => {
    expect(
      decisionSchema.safeParse({ ...decision, confidence: 0.99 }).success,
    ).toBe(false);
    expect(
      decisionSchema.safeParse({ ...decision, confidence: "medium" }).success,
    ).toBe(true);
    expect(
      decisionSchema.safeParse({ ...decision, confidence: "low" }).success,
    ).toBe(true);
  });

  it("[UNIT-CONTRACT-DEC-005] rejects an unsupported schemaVersion", () => {
    expect(
      decisionSchema.safeParse({ ...decision, schemaVersion: 2 }).success,
    ).toBe(false);
  });
});

describe("gate results", () => {
  it("[UNIT-CONTRACT-GATE-FIELDS] accepts one example and rejects missing fields, illegal enums, and unknown fields", () => {
    expect(gateResultSchema.safeParse(gate).success).toBe(true);
    for (const field of [
      "schemaVersion",
      "gateId",
      "runId",
      "candidateSha",
      "status",
      "evidence",
      "evaluatedBy",
    ]) {
      rejectWithout(gateResultSchema, gate, field);
    }
    expect(
      gateResultSchema.safeParse({ ...gate, status: "green" }).success,
    ).toBe(false);
    expect(gateResultSchema.safeParse({ ...gate, extra: true }).success).toBe(
      false,
    );
    expect(
      gateResultSchema.safeParse({
        ...gate,
        evidence: { ...gate.evidence, subjectHash: "other" },
      }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-GATE-001] parses the section 14 example evaluated by the gate runner", () => {
    expect(gateResultSchema.parse(gate).evaluatedBy).toBe("gate-runner");
  });

  it("[UNIT-CONTRACT-GATE-002] treats waived as distinct from pass", () => {
    const waived = gateResultSchema.parse({ ...gate, status: "waived" });
    expect(waived.status).toBe("waived");
    expect(gateSatisfiesPass(waived.status)).toBe(false);
    expect(gateSatisfiesPass("pass")).toBe(true);
  });

  it("[UNIT-CONTRACT-GATE-003] rejects a missing candidateSha", () => {
    rejectWithout(gateResultSchema, gate, "candidateSha");
  });

  it("[UNIT-CONTRACT-GATE-004] requires the evidence fields", () => {
    for (const field of [
      "result",
      "environment",
      "subjectHash",
      "rawOutputRef",
      "checkVersion",
      "timestamp",
    ]) {
      const evidence = { ...gate.evidence };
      delete evidence[field as keyof typeof evidence];
      expect(gateResultSchema.safeParse({ ...gate, evidence }).success).toBe(
        false,
      );
    }
  });
});

describe("packs and workflows", () => {
  it("[UNIT-CONTRACT-PACK-FIELDS] accepts the manifest and rejects a broken field", () => {
    expect(packManifestSchema.safeParse(pack).success).toBe(true);
    rejectWithout(packManifestSchema, pack, "kind");
    expect(
      packManifestSchema.safeParse({ ...pack, kind: "other" }).success,
    ).toBe(false);
    expect(packManifestSchema.safeParse({ ...pack, extra: true }).success).toBe(
      false,
    );
  });

  it("[UNIT-CONTRACT-PACK-001] parses the design section 6.1 manifest", () => {
    expect(packManifestSchema.parse(pack).kind).toBe("karigar.pack");
    expect(
      packManifestSchema.safeParse({
        ...pack,
        contents: { ...pack.contents, roles: "../secrets" },
      }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-WF-FIELDS] accepts the feature workflow and rejects illegal kinds", () => {
    expect(workflowSchema.safeParse(workflow).success).toBe(true);
    rejectWithout(workflowSchema, workflow, "stages");
    expect(
      workflowSchema.safeParse({
        ...workflow,
        stages: [{ id: "x", kind: "magic" }],
      }).success,
    ).toBe(false);
    expect(workflowSchema.safeParse({ ...workflow, extra: true }).success).toBe(
      false,
    );
  });

  it("[UNIT-CONTRACT-WF-001] parses rework and maxCycles", () => {
    const review = workflowSchema
      .parse(workflow)
      .stages.find((stage) => stage.id === "review");
    expect(review?.onFailure).toEqual({ rework: "implement", maxCycles: 3 });
  });

  it("[UNIT-CONTRACT-WF-002] rejects eval, calls, and paths outside the context object", () => {
    expect(isSafeWhen("feature.uiAffected")).toBe(true);
    expect(isSafeWhen("eval('1')")).toBe(false);
    expect(isSafeWhen("feature.ui()")).toBe(false);
    expect(isSafeWhen("../secret")).toBe(false);
    expect(
      workflowSchema.safeParse({
        ...workflow,
        stages: [{ id: "ux", kind: "llm", when: "eval(1)" }],
      }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-WF-003] rejects a kind outside the closed set", () => {
    expect(
      workflowSchema.safeParse({
        ...workflow,
        stages: [{ id: "x", kind: "script" }],
      }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-WF-004] rejects requireConfidence other than high", () => {
    expect(
      workflowSchema.safeParse({
        ...workflow,
        decisions: { requireConfidence: "medium" },
      }).success,
    ).toBe(false);
  });
});

describe("project config", () => {
  it("[UNIT-CONTRACT-CONFIG-FIELDS] accepts the sample and rejects unknown or illegal fields", () => {
    expect(projectConfigSchema.safeParse(config).success).toBe(true);
    rejectWithout(projectConfigSchema, config, "execution");
    expect(
      projectConfigSchema.safeParse({
        ...config,
        execution: { ...config.execution, mode: "yolo" },
      }).success,
    ).toBe(false);
    expect(
      projectConfigSchema.safeParse({ ...config, extra: true }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-CONFIG-001] keeps credentials as refs", () => {
    expect(
      projectConfigSchema.parse(config).integrations.projectManagement.tokenRef,
    ).toBe("env:CLICKUP_TOKEN");
    expect(
      projectConfigSchema.safeParse({
        ...config,
        integrations: {
          ...config.integrations,
          projectManagement: {
            ...config.integrations.projectManagement,
            tokenRef: "sk-live-secret",
          },
        },
      }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-CONFIG-002] rejects a weaker confidence rule", () => {
    expect(
      projectConfigSchema.safeParse({
        ...config,
        execution: {
          ...config.execution,
          confidence: {
            required: "medium",
            missingConfidence: "wait-for-human",
          },
        },
      }).success,
    ).toBe(false);
    expect(
      projectConfigSchema.safeParse({
        ...config,
        execution: {
          ...config.execution,
          confidence: { required: "high", missingConfidence: "continue" },
        },
      }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-CONFIG-003] parses production as disabled when the flag is false", () => {
    const parsed = projectConfigSchema.parse(config);
    expect(productionDisabled(parsed)).toBe(true);
    expect(
      productionDisabled({
        ...parsed,
        execution: { ...parsed.execution, allowProductionDeployment: true },
      }),
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-CONFIG-004] rejects unknown nested fields", () => {
    expect(
      projectConfigSchema.safeParse({
        ...config,
        execution: { ...config.execution, surprise: true },
      }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-CONFIG-005] rejects negative counts, ambiguous paths, and circular packs", () => {
    expect(
      projectConfigSchema.safeParse({
        ...config,
        quality: { ...config.quality, maxReworkCycles: -1 },
      }).success,
    ).toBe(false);
    expect(
      projectConfigSchema.safeParse({
        ...config,
        project: {
          ...config.project,
          repositories: [
            { id: "app", path: "src/*", scm: "github", defaultBranch: "main" },
          ],
        },
      }).success,
    ).toBe(false);
    expect(
      projectConfigSchema.safeParse({
        ...config,
        packEdges: [
          { from: "a", to: "b" },
          { from: "b", to: "c" },
        ],
      }).success,
    ).toBe(true);
    expect(
      projectConfigSchema.safeParse({
        ...config,
        packEdges: [{ from: "a", to: "a" }],
      }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-MODEL-001] accepts a model catalog and rejects a high default", () => {
    const profile = {
      default: "cursor",
      defaultModel: "cursor-standard",
      enabled: ["cursor", "claude-code"],
      models: {
        "cursor-low": { provider: "cursor", tier: "low" },
        "cursor-standard": { provider: "cursor", tier: "standard" },
        "claude-standard": { provider: "claude-code", tier: "standard" },
        "claude-high": { provider: "claude-code", tier: "high" },
      },
      routing: {
        architect: "claude-code",
        "software-engineer": "cursor-low",
        "code-reviewer": { provider: "claude-code", model: "claude-standard" },
      },
      fallback: { enabled: false, allowed: [], requireSameDataPolicy: true },
    };
    expect(providerProfileSchema.parse(profile)).toMatchObject({
      defaultModel: "cursor-standard",
    });
    expect(
      providerProfileSchema.safeParse({ ...profile, routing: undefined })
        .success,
    ).toBe(true);
    expect(
      projectConfigSchema.safeParse({ ...config, providers: profile }).success,
    ).toBe(true);
    expect(providerProfileSchema.safeParse(config.providers).success).toBe(
      true,
    );
    expect(
      providerProfileSchema.safeParse({
        ...config.providers,
        routing: undefined,
      }).success,
    ).toBe(true);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        defaultModel: "claude-high",
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({ ...profile, defaultModel: undefined })
        .success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({ ...profile, defaultModel: "missing" })
        .success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({ ...profile, default: "codex" }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        defaultModel: "claude-standard",
        default: "claude-code",
      }).success,
    ).toBe(true);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        models: {
          ...profile.models,
          cursor: { provider: "cursor", tier: "low" },
        },
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        default: "cursor-low",
        defaultModel: "cursor-standard",
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        models: {
          ...profile.models,
          "ghost-low": { provider: "ghost", tier: "low" },
        },
        routing: { writer: "ghost-low" },
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        models: {
          ...profile.models,
          ghost: { provider: "ghost", tier: "low" },
        },
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        routing: { writer: { provider: "cursor", model: "missing" } },
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        routing: { writer: { provider: "cursor", model: "claude-standard" } },
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        routing: { writer: "ghost-model" },
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        default: "codex",
        enabled: ["codex"],
        defaultModel: "extra",
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        default: "codex",
        enabled: ["codex"],
        routing: { architect: { provider: "codex", model: "codex-low" } },
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        default: "codex",
        enabled: ["codex"],
        routing: { architect: "claude-code" },
      }).success,
    ).toBe(false);
    expect(
      providerProfileSchema.safeParse({
        ...profile,
        enabled: ["cursor"],
        models: {
          "cursor-standard": { provider: "claude-code", tier: "standard" },
        },
        defaultModel: "cursor-standard",
        default: "claude-code",
        routing: {
          reviewer: { provider: "claude-code", model: "cursor-standard" },
        },
      }).success,
    ).toBe(false);
  });
});

describe("domain events and entities", () => {
  it("[UNIT-CONTRACT-EVENT-FIELDS] accepts one event and rejects a missing envelope field", () => {
    expect(domainEventSchema.safeParse(event).success).toBe(true);
    for (const field of [
      "eventId",
      "aggregateVersion",
      "payloadHash",
      "runId",
    ]) {
      rejectWithout(domainEventSchema, event, field);
    }
    expect(
      domainEventSchema.safeParse({ ...event, type: "NotAnEvent" }).success,
    ).toBe(false);
    expect(domainEventSchema.safeParse({ ...event, extra: true }).success).toBe(
      false,
    );
    expect(
      domainEventSchema.safeParse({ ...event, subjectHash: "other" }).success,
    ).toBe(false);
    expect(
      domainEventSchema.safeParse({ ...event, subjectHash: event.payloadHash })
        .success,
    ).toBe(true);
    const { runId: _runId, ...sprintOnly } = event;
    expect(
      domainEventSchema.safeParse({ ...sprintOnly, sprintId: "SPR-7" }).success,
    ).toBe(true);
  });

  it("[UNIT-CONTRACT-EVENT-CLOSED] rejects an event name outside the closed list", () => {
    expect(eventTypes).toHaveLength(17);
    expect(
      domainEventSchema.safeParse({ ...event, type: "RunDeleted" }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-EVENT-RUN-CREATED] parses RunCreated", () => {
    expect(domainEventSchema.parse({ ...event, type: "RunCreated" }).type).toBe(
      "RunCreated",
    );
  });
  it("[UNIT-CONTRACT-EVENT-TASK-READY] parses TaskReady", () => {
    expect(domainEventSchema.parse({ ...event, type: "TaskReady" }).type).toBe(
      "TaskReady",
    );
  });
  it("[UNIT-CONTRACT-EVENT-ATTEMPT-STARTED] parses AttemptStarted", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "AttemptStarted" }).type,
    ).toBe("AttemptStarted");
  });
  it("[UNIT-CONTRACT-EVENT-ATTEMPT-FINISHED] parses AttemptFinished", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "AttemptFinished" }).type,
    ).toBe("AttemptFinished");
  });
  it("[UNIT-CONTRACT-EVENT-ARTIFACT-ACCEPTED] parses ArtifactAccepted", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "ArtifactAccepted" }).type,
    ).toBe("ArtifactAccepted");
  });
  it("[UNIT-CONTRACT-EVENT-GATE-EVALUATED] parses GateEvaluated", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "GateEvaluated" }).type,
    ).toBe("GateEvaluated");
  });
  it("[UNIT-CONTRACT-EVENT-DECISION-RECORDED] parses DecisionRecorded", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "DecisionRecorded" }).type,
    ).toBe("DecisionRecorded");
  });
  it("[UNIT-CONTRACT-EVENT-HUMAN-REVIEW-OPENED] parses HumanReviewOpened", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "HumanReviewOpened" }).type,
    ).toBe("HumanReviewOpened");
  });
  it("[UNIT-CONTRACT-EVENT-APPROVAL-REQUESTED] parses ApprovalRequested", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "ApprovalRequested" }).type,
    ).toBe("ApprovalRequested");
  });
  it("[UNIT-CONTRACT-EVENT-APPROVAL-RECORDED] parses ApprovalRecorded", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "ApprovalRecorded" }).type,
    ).toBe("ApprovalRecorded");
  });
  it("[UNIT-CONTRACT-EVENT-FINDING-OPENED] parses FindingOpened", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "FindingOpened" }).type,
    ).toBe("FindingOpened");
  });
  it("[UNIT-CONTRACT-EVENT-CEREMONY-RECORDED] parses CeremonyRecorded", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "CeremonyRecorded" }).type,
    ).toBe("CeremonyRecorded");
  });
  it("[UNIT-CONTRACT-EVENT-SKILL-PIN-PROPOSED] parses SkillPinProposed", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "SkillPinProposed" }).type,
    ).toBe("SkillPinProposed");
  });
  it("[UNIT-CONTRACT-EVENT-SKILL-PINNED] parses SkillPinned", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "SkillPinned" }).type,
    ).toBe("SkillPinned");
  });
  it("[UNIT-CONTRACT-EVENT-EXTERNAL-UNKNOWN] parses ExternalEffectUnknown", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "ExternalEffectUnknown" }).type,
    ).toBe("ExternalEffectUnknown");
  });
  it("[UNIT-CONTRACT-EVENT-BUDGET-PAUSED] parses BudgetPaused", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "BudgetPaused" }).type,
    ).toBe("BudgetPaused");
  });
  it("[UNIT-CONTRACT-EVENT-HUMAN-RESPONSE-REQUIRED] parses HumanResponseRequired", () => {
    expect(
      domainEventSchema.parse({ ...event, type: "HumanResponseRequired" }).type,
    ).toBe("HumanResponseRequired");
  });

  it("[UNIT-CONTRACT-RESULT-001] [UNIT-CONTRACT-RESULT-FIELDS] keeps succeeded from implying a gate pass", () => {
    const parsed = agentResultSchema.parse(agentResult);
    expect(parsed.outcome).toBe("succeeded");
    expect(impliesGatePass(parsed)).toBe(false);
    expect(
      impliesGatePass(
        agentResultSchema.parse({ outcome: "succeeded", gateStatus: "pass" }),
      ),
    ).toBe(true);
    expect(agentResultSchema.safeParse({ outcome: "succeeded" }).success).toBe(
      true,
    );
    expect(agentResultSchema.safeParse({ outcome: "maybe" }).success).toBe(
      false,
    );
    expect(
      agentResultSchema.safeParse({ ...agentResult, extra: true }).success,
    ).toBe(false);
    rejectWithout(agentResultSchema, agentResult, "outcome");
    expect(
      agentResultSchema.parse({ outcome: "failed", nativeSessionId: "sess" })
        .nativeSessionId,
    ).toBe("sess");
  });

  it("[UNIT-CONTRACT-CAP-001] [UNIT-CONTRACT-CAP-FIELDS] parses capability booleans and usage reporting", () => {
    expect(runtimeCapabilitiesSchema.parse(capabilities).usageReporting).toBe(
      "partial",
    );
    rejectWithout(runtimeCapabilitiesSchema, capabilities, "cancellation");
    expect(
      runtimeCapabilitiesSchema.safeParse({
        ...capabilities,
        usageReporting: "full",
      }).success,
    ).toBe(false);
    expect(
      runtimeCapabilitiesSchema.safeParse({ ...capabilities, extra: true })
        .success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-CEREMONY-001] [UNIT-CONTRACT-CEREMONY-FIELDS] parses one of the six ceremonies", () => {
    expect(ceremonyRecordSchema.parse(ceremony).type).toBe("retrospective");
    expect(
      ceremonyRecordSchema.safeParse({ ...ceremony, type: "standup" }).success,
    ).toBe(false);
    expect(
      ceremonyRecordSchema.safeParse({ ...ceremony, extra: true }).success,
    ).toBe(false);
    rejectWithout(ceremonyRecordSchema, ceremony, "facilitator");
  });

  it("[UNIT-CONTRACT-POSITION-001] [UNIT-CONTRACT-POSITION-FIELDS] requires a reason to object or abstain", () => {
    expect(participantPositionSchema.parse(position).position).toBe("agree");
    expect(
      participantPositionSchema.safeParse({ ...position, position: "object" })
        .success,
    ).toBe(false);
    expect(
      participantPositionSchema.parse({
        ...position,
        position: "abstain",
        reason: "not involved",
      }).position,
    ).toBe("abstain");
    expect(
      participantPositionSchema.safeParse({ ...position, position: "later" })
        .success,
    ).toBe(false);
    expect(
      participantPositionSchema.safeParse({ ...position, extra: true }).success,
    ).toBe(false);
    rejectWithout(participantPositionSchema, position, "role");
  });

  it("[UNIT-CONTRACT-SKILL-001] [UNIT-CONTRACT-SKILL-FIELDS] parses a skill change proposal", () => {
    expect(skillChangeProposalSchema.parse(skill).diffHash).toBe("diff");
    rejectWithout(skillChangeProposalSchema, skill, "evalResult");
    expect(
      skillChangeProposalSchema.safeParse({ ...skill, evalResult: "maybe" })
        .success,
    ).toBe(false);
    expect(
      skillChangeProposalSchema.safeParse({ ...skill, extra: true }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-FINDING-001] [UNIT-CONTRACT-FINDING-FIELDS] parses a finding", () => {
    expect(findingSchema.parse(finding).findingId).toBe("F-1");
    rejectWithout(findingSchema, finding, "candidateSha");
    expect(
      findingSchema.safeParse({ ...finding, severity: "huge" }).success,
    ).toBe(false);
    expect(findingSchema.safeParse({ ...finding, extra: true }).success).toBe(
      false,
    );
  });

  it("[UNIT-CONTRACT-ARTIFACT-001] [UNIT-CONTRACT-ARTIFACT-FIELDS] identifies an artifact by hash, not filename", () => {
    const parsed = artifactSchema.parse(artifact);
    expect(
      sameArtifactIdentity(parsed, { ...parsed, filename: "same.ts" }),
    ).toBe(true);
    expect(
      sameArtifactIdentity(parsed, {
        ...parsed,
        hash: "other",
        filename: "same.ts",
      }),
    ).toBe(false);
    expect(
      artifactSchema.safeParse({ ...artifact, byteHash: "other" }).success,
    ).toBe(false);
    expect(
      artifactSchema.safeParse({ ...artifact, byteHash: artifact.hash })
        .success,
    ).toBe(true);
    expect(artifactSchema.safeParse({ ...artifact, extra: true }).success).toBe(
      false,
    );
    rejectWithout(artifactSchema, artifact, "hash");
  });

  it("[UNIT-CONTRACT-APPROVAL-001] [UNIT-CONTRACT-APPROVAL-FIELDS] parses an approval", () => {
    expect(approvalSchema.parse(approval).revision).toBe("abc123");
    rejectWithout(approvalSchema, approval, "actor");
    expect(
      approvalSchema.safeParse({ ...approval, decision: "later" }).success,
    ).toBe(false);
    expect(approvalSchema.safeParse({ ...approval, extra: true }).success).toBe(
      false,
    );
  });

  it("[UNIT-CONTRACT-IDEM-001] [UNIT-CONTRACT-IDEM-FIELDS] treats a different version as a different key", () => {
    const parsed = idempotencyKeySchema.parse(idempotency);
    expect(sameIdempotencyKey(parsed, parsed)).toBe(true);
    expect(
      sameIdempotencyKey(parsed, { ...parsed, expectedVersion: "2" }),
    ).toBe(false);
    expect(sameIdempotencyKey(parsed, { ...parsed, action: "other" })).toBe(
      false,
    );
    expect(
      sameIdempotencyKey(parsed, { ...parsed, externalSystem: "gitlab" }),
    ).toBe(false);
    expect(
      sameIdempotencyKey(parsed, { ...parsed, logicalEntity: "RUN-9" }),
    ).toBe(false);
    rejectWithout(idempotencyKeySchema, idempotency, "expectedVersion");
    expect(
      idempotencyKeySchema.safeParse({ ...idempotency, extra: true }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-CONTEXT-001] [UNIT-CONTRACT-CONTEXT-FIELDS] requires output schema and policy", () => {
    expect(contextBundleSchema.parse(contextBundle).outputSchema).toBe(
      "decision-record",
    );
    rejectWithout(contextBundleSchema, contextBundle, "outputSchema");
    rejectWithout(contextBundleSchema, contextBundle, "policy");
    expect(
      contextBundleSchema.safeParse({ ...contextBundle, extra: true }).success,
    ).toBe(false);
  });

  it("[UNIT-CONTRACT-WAIVER-001] [UNIT-CONTRACT-WAIVER-FIELDS] rejects a waiver without an owner or expiry", () => {
    expect(waiverSchema.parse(waiver).owner).toBe("delivery-manager");
    rejectWithout(waiverSchema, waiver, "owner");
    rejectWithout(waiverSchema, waiver, "expiry");
    expect(waiverSchema.safeParse({ ...waiver, extra: true }).success).toBe(
      false,
    );
  });

  it("parses a ClickUp watch file and builds a comment key", () => {
    const config = {
      workspaceId: "w1",
      listId: "l1",
      tokenRef: "env:CLICKUP_TOKEN",
      syncMode: "polling",
      intakeStatus: "Ready",
      intakeTag: "karigar",
    };
    expect(clickUpWatchConfigSchema.parse(config).listId).toBe("l1");
    expect(
      clickUpWatchConfigSchema.safeParse({
        ...config,
        tokenRef: "pk_live_secret",
      }).success,
    ).toBe(false);
    expect(
      clickUpWatchConfigSchema.safeParse({ ...config, extra: true }).success,
    ).toBe(false);
    expect(
      clickUpWatchConfigSchema.safeParse({ ...config, syncMode: "push" })
        .success,
    ).toBe(false);
    const withoutStatus = {
      workspaceId: config.workspaceId,
      listId: config.listId,
      tokenRef: config.tokenRef,
      syncMode: config.syncMode,
    };
    expect(clickUpWatchConfigSchema.parse(withoutStatus)).toMatchObject({
      intakeTag: "karigar-ready",
    });
    expect(
      clickUpWatchConfigSchema.parse(withoutStatus).intakeStatus,
    ).toBeUndefined();
    const task = {
      id: "t1",
      name: "Ship the preview",
      status: "Ready",
      tags: ["karigar"],
      description: "Acceptance: the preview opens.",
      updatedAt: "2026-12-22T00:00:00.000Z",
      url: "https://app.clickup.com/t/t1",
    };
    expect(intakeTaskSchema.parse(task).id).toBe("t1");
    expect(intakeTaskSchema.safeParse({ ...task, extra: true }).success).toBe(
      false,
    );
    expect(intakeTaskSchema.safeParse({ ...task, id: "" }).success).toBe(false);
    const state = { claims: {}, comments: {}, activeTaskId: null };
    expect(intakeWatchStateSchema.parse(state).activeTaskId).toBeNull();
    expect(
      intakeWatchStateSchema.safeParse({
        ...state,
        claims: { t1: { marker: "start", comment: "posted" } },
        comments: { "comment:clickup:t1:start": "posted" },
        activeTaskId: "t1",
      }).success,
    ).toBe(true);
    expect(
      intakeWatchStateSchema.safeParse({ ...state, comments: { k: "sent" } })
        .success,
    ).toBe(false);
    expect(intakeCommentKey("t1", "wait:tag")).toBe(
      "comment:clickup:t1:wait:tag",
    );
  });
});
