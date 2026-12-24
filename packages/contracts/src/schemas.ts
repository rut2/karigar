import { z } from "zod";

export const SCHEMA_VERSION = 1;

export const failureClasses = [
  "installation",
  "auth",
  "capability",
  "permission",
  "connectivity",
] as const;

export type FailureClass = (typeof failureClasses)[number];

const rubricKeys = [
  "requirementUnambiguous",
  "evidencePresent",
  "noConflictingFinding",
  "insideRoleAuthority",
  "schemaValid",
] as const;

export const rubricSchema = z
  .object({
    requirementUnambiguous: z.boolean(),
    evidencePresent: z.boolean(),
    noConflictingFinding: z.boolean(),
    insideRoleAuthority: z.boolean(),
    schemaValid: z.boolean(),
  })
  .strict();

export const decisionSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    decisionId: z.string().min(1),
    runId: z.string().min(1),
    sprintId: z.string().min(1).optional(),
    role: z.string().min(1),
    attemptId: z.string().min(1),
    workflowId: z.string().min(1),
    stageId: z.string().min(1),
    choice: z.string().min(1),
    alternatives: z.array(z.string()),
    evidenceRefs: z.array(z.string()),
    confidence: z.enum(["high", "medium", "low"]),
    confidenceRationale: z.string().min(1),
    rubric: rubricSchema,
    policyAllows: z.boolean(),
    humanRequired: z.boolean(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      value.alternatives.length === 0 &&
      !/empty alternatives/i.test(value.confidenceRationale)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["alternatives"],
        message: "empty alternatives require a rationale that says why",
      });
    }
  });

export function parseDecision(
  input: unknown,
  context?: { sprintId?: string },
): z.SafeParseReturnType<unknown, z.infer<typeof decisionSchema>> {
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return parsed;
  if (context?.sprintId && !parsed.data.sprintId) {
    return {
      success: false,
      error: new z.ZodError([
        {
          code: z.ZodIssueCode.custom,
          path: ["sprintId"],
          message: "sprintId is required when the run has a sprint",
        },
      ]),
    };
  }
  return parsed;
}

export const gateStatuses = [
  "pass",
  "fail",
  "blocked",
  "not_applicable",
  "unknown",
  "waived",
] as const;

export const gateEvidenceSchema = z
  .object({
    result: z.enum(gateStatuses),
    environment: z.string().min(1),
    subjectHash: z.string().min(1),
    rawOutputRef: z.string().min(1),
    checkVersion: z.string().min(1),
    timestamp: z.string().min(1),
  })
  .strict();

export const gateResultSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    gateId: z.string().min(1),
    runId: z.string().min(1),
    candidateSha: z.string().min(1),
    policyVersion: z.string().min(1),
    status: z.enum(gateStatuses),
    checks: z.array(
      z
        .object({
          id: z.string().min(1),
          exitCode: z.number().int(),
          evidenceRef: z.string().min(1),
        })
        .strict(),
    ),
    requirementIds: z.array(z.string()),
    evaluatedBy: z.string().min(1),
    evaluatedAt: z.string().min(1),
    evidence: gateEvidenceSchema,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.evidence.subjectHash !== value.candidateSha) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["evidence", "subjectHash"],
        message: "subject hash does not match candidateSha",
      });
    }
  });

export function gateSatisfiesPass(
  status: (typeof gateStatuses)[number],
): boolean {
  return status === "pass";
}

const relativePath = z
  .string()
  .refine((value) => !value.includes("..") && !value.startsWith("/"), {
    message: "pack path must stay inside the pack",
  });

export const packManifestSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    kind: z.literal("karigar.pack"),
    id: z.string().min(1),
    version: z.string().min(1),
    contents: z
      .object({
        roles: relativePath,
        skills: relativePath,
        workflows: relativePath,
        ceremonies: relativePath,
        policies: relativePath,
      })
      .strict(),
  })
  .strict();

export function isSafeWhen(expression: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(expression);
}

const whenSchema = z.string().refine(isSafeWhen, {
  message: "when must be a dotted context path",
});

export const workflowSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    id: z.string().min(1),
    version: z.string().min(1),
    decisions: z
      .object({
        requireConfidence: z.literal("high"),
      })
      .strict(),
    stages: z.array(
      z
        .object({
          id: z.string().min(1),
          role: z.string().min(1).optional(),
          roleFrom: z.string().min(1).optional(),
          kind: z.enum(["llm", "command", "human", "integration"]),
          produces: z.array(z.string()).optional(),
          needs: z.array(z.string()).optional(),
          when: whenSchema.optional(),
          gate: z.string().min(1).optional(),
          fanOut: z.string().min(1).optional(),
          forEach: z.string().min(1).optional(),
          isolation: z.string().min(1).optional(),
          workflow: z.string().min(1).optional(),
          action: z.string().min(1).optional(),
          onFailure: z
            .object({
              rework: z.string().min(1),
              maxCycles: z.number().int().positive(),
            })
            .strict()
            .optional(),
        })
        .strict(),
    ),
  })
  .strict();

export const credentialRefSchema = z.string().regex(/^(env|os):[A-Z0-9_]+$/);

export const modelTierSchema = z.enum(["low", "standard", "high"]);

const modelEntrySchema = z
  .object({
    provider: z.string().min(1),
    tier: modelTierSchema,
  })
  .strict();

const routeValueSchema = z.union([
  z.string().min(1),
  z
    .object({
      provider: z.string().min(1),
      model: z.string().min(1),
    })
    .strict(),
]);

function providerIssue(
  ctx: z.RefinementCtx,
  path: (string | number)[],
  message: string,
): void {
  ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
}

export const providerProfileSchema = z
  .object({
    default: z.string().min(1),
    enabled: z.array(z.string()),
    defaultModel: z.string().min(1).optional(),
    models: z.record(modelEntrySchema).optional(),
    routing: z.record(routeValueSchema).optional(),
    fallback: z
      .object({
        enabled: z.boolean(),
        allowed: z.array(z.string()),
        requireSameDataPolicy: z.boolean(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const enabled = new Set(value.enabled);
    if (!enabled.has(value.default))
      providerIssue(ctx, ["default"], "disabled_provider");
    const models = value.models;
    if (!models) {
      if (value.defaultModel)
        providerIssue(ctx, ["defaultModel"], "model_unassigned");
      for (const [role, route] of Object.entries(value.routing ?? {})) {
        if (typeof route !== "string")
          providerIssue(ctx, ["routing", role], "model_unassigned");
        else if (!enabled.has(route))
          providerIssue(ctx, ["routing", role], "disabled_provider");
      }
      return;
    }
    if (!value.defaultModel || !models[value.defaultModel]) {
      providerIssue(
        ctx,
        ["defaultModel"],
        value.defaultModel ? "unknown_model" : "model_unassigned",
      );
      return;
    }
    const selected = models[value.defaultModel];
    if (selected.tier === "high")
      providerIssue(ctx, ["defaultModel"], "high_default");
    if (selected.provider !== value.default)
      providerIssue(ctx, ["defaultModel"], "disabled_provider");
    for (const [id, model] of Object.entries(models)) {
      if (enabled.has(id) || id === value.default)
        providerIssue(ctx, ["models", id], "ambiguous_route");
      if (!enabled.has(model.provider))
        providerIssue(ctx, ["models", id], "disabled_provider");
    }
    for (const [role, route] of Object.entries(value.routing ?? {})) {
      if (typeof route === "string") {
        const named = models[route];
        if (named) {
          if (!enabled.has(named.provider))
            providerIssue(ctx, ["routing", role], "disabled_provider");
        } else if (!enabled.has(route))
          providerIssue(ctx, ["routing", role], "unknown_model");
      } else {
        const named = models[route.model];
        if (!named || named.provider !== route.provider) {
          providerIssue(ctx, ["routing", role], "unknown_model");
        } else if (!enabled.has(route.provider))
          providerIssue(ctx, ["routing", role], "disabled_provider");
      }
    }
  });

export type ProviderProfile = z.infer<typeof providerProfileSchema>;
export type ModelTier = z.infer<typeof modelTierSchema>;

export const projectConfigSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    project: z
      .object({
        id: z.string().min(1),
        teamProfile: z.enum(["solo", "squad"]),
        repositories: z.array(
          z
            .object({
              id: z.string().min(1),
              path: z
                .string()
                .min(1)
                .refine((value) => !value.includes("*"), "ambiguous path"),
              scm: z.enum(["github", "gitlab", "local"]),
              defaultBranch: z.string().min(1),
            })
            .strict(),
        ),
      })
      .strict(),
    providers: providerProfileSchema,
    execution: z
      .object({
        mode: z.enum([
          "plan-only",
          "supervised",
          "approval-gated",
          "policy-autonomous",
          "emergency",
        ]),
        maxConcurrentTasks: z.number().int().positive(),
        maxConcurrentPerRepository: z.number().int().positive(),
        maxAttempts: z.number().int().positive(),
        taskTimeoutMinutes: z.number().positive(),
        maxRunMinutes: z.number().positive(),
        workspaceIsolation: z.enum(["worktree"]),
        requireSandboxForUntrustedCode: z.boolean(),
        allowProductionDeployment: z.boolean(),
        confidence: z
          .object({
            required: z.literal("high"),
            missingConfidence: z.literal("wait-for-human"),
          })
          .strict(),
        budget: z
          .object({
            currency: z.string().min(1),
            maxKnownCost: z.number().nonnegative(),
            unknownCostPolicy: z.enum(["pause-before-new-task"]),
          })
          .strict(),
      })
      .strict(),
    scrum: z
      .object({
        timezone: z.string().min(1),
        sprintLengthDays: z.number().int().positive(),
        ceremonies: z.array(
          z.enum([
            "backlog-refinement",
            "release-planning",
            "sprint-planning",
            "daily-scrum",
            "sprint-review",
            "retrospective",
          ]),
        ),
        dailyScrumHour: z.number().int().min(0).max(23),
        skillPin: z.literal("next-sprint-only"),
      })
      .strict(),
    integrations: z
      .object({
        projectManagement: z
          .object({
            adapter: z.string().min(1),
            workspaceId: z.string().min(1),
            listId: z.string().min(1),
            tokenRef: credentialRefSchema,
            syncMode: z.enum(["polling", "webhook"]),
            intakeStatus: z.string().min(1).optional(),
            intakeTag: z.string().min(1).default("karigar-ready"),
            fieldsMapping: relativePath,
          })
          .strict(),
        scm: z
          .object({
            github: z
              .object({ credentialRef: credentialRefSchema })
              .strict()
              .optional(),
            gitlab: z
              .object({
                baseUrl: z.string().url(),
                credentialRef: credentialRefSchema,
              })
              .strict()
              .optional(),
          })
          .strict(),
      })
      .strict(),
    quality: z
      .object({
        profiles: relativePath,
        commands: relativePath,
        requireIndependentReview: z.boolean(),
        requireEvidenceOnCandidateSha: z.boolean(),
        maxReworkCycles: z.number().int().nonnegative(),
        newCriticalFindingsAllowed: z.number().int().nonnegative(),
        changedLineCoverageTarget: z.number().nonnegative(),
      })
      .strict(),
    approvals: z
      .object({
        scope: z.string().min(1),
        arb: z.string().min(1),
        srr: z.string().min(1),
        uat: z.string().min(1),
        production: z.literal("human-required"),
        governanceChanges: z.literal("human-required"),
        confidenceReviews: z.literal("human-required"),
      })
      .strict(),
    storage: z
      .object({
        adapter: z.enum(["sqlite"]),
        path: z.string().min(1),
        artifactPath: z.string().min(1),
      })
      .strict(),
    packEdges: z
      .array(
        z
          .object({
            from: z.string().min(1),
            to: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (!value.packEdges) return;
    const edges = value.packEdges;
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const outgoing = new Map<string, string[]>();
    for (const edge of edges) {
      const list = outgoing.get(edge.from) ?? [];
      list.push(edge.to);
      outgoing.set(edge.from, list);
    }
    const walk = (node: string): boolean => {
      if (visiting.has(node)) return true;
      if (visited.has(node)) return false;
      visiting.add(node);
      for (const next of outgoing.get(node) ?? []) {
        if (walk(next)) return true;
      }
      visiting.delete(node);
      visited.add(node);
      return false;
    };
    for (const node of outgoing.keys()) {
      if (walk(node)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["packEdges"],
          message: "circular pack path",
        });
        return;
      }
    }
  });

export function productionDisabled(
  config: z.infer<typeof projectConfigSchema>,
): boolean {
  return config.execution.allowProductionDeployment === false;
}

export const eventTypes = [
  "RunCreated",
  "TaskReady",
  "AttemptStarted",
  "AttemptFinished",
  "ArtifactAccepted",
  "GateEvaluated",
  "DecisionRecorded",
  "HumanReviewOpened",
  "ApprovalRequested",
  "ApprovalRecorded",
  "FindingOpened",
  "CeremonyRecorded",
  "SkillPinProposed",
  "SkillPinned",
  "ExternalEffectUnknown",
  "BudgetPaused",
  "HumanResponseRequired",
] as const;

export const domainEventSchema = z
  .object({
    type: z.enum(eventTypes),
    eventId: z.string().min(1),
    aggregateVersion: z.number().int().nonnegative(),
    payloadHash: z.string().min(1),
    runId: z.string().min(1).optional(),
    sprintId: z.string().min(1).optional(),
    subjectHash: z.string().min(1).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (!value.runId && !value.sprintId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["runId"],
        message: "event requires runId or sprintId",
      });
    }
    if (value.subjectHash && value.subjectHash !== value.payloadHash) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["subjectHash"],
        message: "hash mismatch",
      });
    }
  });

export const agentResultSchema = z
  .object({
    outcome: z.enum(["succeeded", "failed", "blocked", "unknown"]),
    gateStatus: z.enum(gateStatuses).optional(),
    nativeSessionId: z.string().min(1).optional(),
  })
  .strict();

export function impliesGatePass(
  result: z.infer<typeof agentResultSchema>,
): boolean {
  return result.gateStatus === "pass";
}

export const runtimeCapabilitiesSchema = z
  .object({
    structuredOutput: z.boolean(),
    cancellation: z.boolean(),
    permissionIsolation: z.boolean(),
    usageReporting: z.enum(["none", "partial", "reported"]),
  })
  .strict();

export const ceremonyTypes = [
  "backlog-refinement",
  "release-planning",
  "sprint-planning",
  "daily-scrum",
  "sprint-review",
  "retrospective",
] as const;

export const ceremonyRecordSchema = z
  .object({
    ceremonyId: z.string().min(1),
    type: z.enum(ceremonyTypes),
    facilitator: z.string().min(1),
    participantIds: z.array(z.string().min(1)),
    status: z.enum(["draft", "recorded"]),
    evidenceRefs: z.array(z.string()),
  })
  .strict();

export const participantPositionSchema = z
  .object({
    ceremonyId: z.string().min(1),
    role: z.string().min(1),
    position: z.enum(["agree", "object", "abstain"]),
    reason: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.position !== "agree" && !value.reason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "object and abstain require a reason",
      });
    }
  });

export const skillChangeProposalSchema = z
  .object({
    skillId: z.string().min(1),
    fromVersion: z.string().min(1),
    toVersion: z.string().min(1),
    diffHash: z.string().min(1),
    ownerRole: z.string().min(1),
    evalResult: z.enum(["pass", "fail"]),
    adoptionState: z.enum(["proposed", "pinned", "rejected"]),
  })
  .strict();

export const findingSchema = z
  .object({
    findingId: z.string().min(1),
    stageId: z.string().min(1),
    requirementId: z.string().min(1),
    severity: z.enum(["low", "medium", "high", "critical"]),
    reproducibility: z.enum(["always", "intermittent", "unknown"]),
    artifactRef: z.string().min(1),
    candidateSha: z.string().min(1),
    evidence: z.string().min(1),
    proposedResolution: z.string().min(1),
    owner: z.string().min(1),
    status: z.enum(["open", "closed"]),
    disposition: z.enum(["open", "fixed", "waived"]),
  })
  .strict();

export const artifactSchema = z
  .object({
    hash: z.string().min(1),
    storageUri: z.string().min(1),
    producerAttempt: z.string().min(1),
    revision: z.string().min(1),
    classification: z.enum(["source", "evidence", "prompt", "report"]),
    retention: z.enum(["run", "sprint", "until-unreferenced"]),
    byteHash: z.string().min(1).optional(),
    filename: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.byteHash && value.byteHash !== value.hash) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["byteHash"],
        message: "hash mismatch",
      });
    }
  });

export function sameArtifactIdentity(
  left: z.infer<typeof artifactSchema>,
  right: z.infer<typeof artifactSchema>,
): boolean {
  return left.hash === right.hash;
}

export const approvalSchema = z
  .object({
    actor: z.string().min(1),
    role: z.string().min(1),
    gate: z.string().min(1),
    revision: z.string().min(1),
    decision: z.enum(["approve", "reject"]),
    rationale: z.string().min(1),
    scope: z.string().min(1),
    expiry: z.string().min(1),
    auditTimestamp: z.string().min(1),
  })
  .strict();

export const idempotencyKeySchema = z
  .object({
    action: z.string().min(1),
    externalSystem: z.string().min(1),
    logicalEntity: z.string().min(1),
    expectedVersion: z.string().min(1),
  })
  .strict();

export function sameIdempotencyKey(
  left: z.infer<typeof idempotencyKeySchema>,
  right: z.infer<typeof idempotencyKeySchema>,
): boolean {
  return (
    left.action === right.action &&
    left.externalSystem === right.externalSystem &&
    left.logicalEntity === right.logicalEntity &&
    left.expectedVersion === right.expectedVersion
  );
}

export const clickUpWatchConfigSchema = z
  .object({
    workspaceId: z.string().min(1),
    listId: z.string().min(1),
    tokenRef: credentialRefSchema,
    syncMode: z.enum(["polling", "webhook"]),
    intakeStatus: z.string().min(1).optional(),
    intakeTag: z.string().min(1).default("karigar-ready"),
  })
  .strict();

export const intakeTaskSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    status: z.string().min(1),
    tags: z.array(z.string()),
    description: z.string(),
    updatedAt: z.string().min(1),
    url: z.string().min(1),
  })
  .strict();

export const intakeWatchStateSchema = z
  .object({
    claims: z.record(
      z
        .object({
          marker: z.string().min(1),
          comment: z.enum(["posted", "unknown"]),
        })
        .strict(),
    ),
    comments: z.record(z.enum(["posted", "unknown"])),
    activeTaskId: z.string().min(1).nullable(),
  })
  .strict();

export type ClickUpWatchConfig = z.infer<typeof clickUpWatchConfigSchema>;
export type IntakeTask = z.infer<typeof intakeTaskSchema>;
export type IntakeWatchState = z.infer<typeof intakeWatchStateSchema>;

export function intakeCommentKey(taskId: string, marker: string): string {
  const key = {
    action: "comment",
    externalSystem: "clickup",
    logicalEntity: taskId,
    expectedVersion: marker,
  };
  return `${key.action}:${key.externalSystem}:${key.logicalEntity}:${key.expectedVersion}`;
}

export const contextBundleSchema = z
  .object({
    requirementIds: z.array(z.string()),
    artifactHashes: z.array(z.string()),
    repoRef: z.string().min(1),
    skillVersions: z.array(z.string()),
    policyVersion: z.string().min(1),
    sprintId: z.string().min(1).optional(),
    permittedActions: z.array(z.string()),
    outputSchema: z.string().min(1),
    policy: z.string().min(1),
    rubric: z.string().min(1),
    budget: z.string().min(1),
    deadline: z.string().min(1),
  })
  .strict();

export const portNames = [
  "Clock",
  "IdGenerator",
  "StateStore",
  "ArtifactStore",
  "Queue",
  "Runtime",
  "GateRunner",
  "SecretBroker",
  "IntegrationBroker",
] as const;

export interface Clock {
  now(): string;
}

export interface IdGenerator {
  next(scope: string): string;
}

export interface StateStore {
  commit(
    state: unknown,
    outbox: unknown,
  ): { ok: true } | { ok: false; error: "unknown" };
  read(id: string): unknown;
}

export interface ArtifactStore {
  put(bytes: Uint8Array): { hash: string };
  get(hash: string): Uint8Array | undefined;
}

export interface Queue {
  lease(workerId: string): { generation: number } | undefined;
  fence(generation: number): boolean;
}

export interface Runtime {
  probe(): { ok: boolean; failureClass?: string };
  execute(task: unknown): {
    outcome: "succeeded" | "failed" | "blocked" | "unknown";
  };
  cancel(attemptId: string): { outcome: "canceled" | "unknown" };
  reconcile(key: string): { outcome: "succeeded" | "failed" | "unknown" };
}

export interface GateRunner {
  run(command: readonly string[]): {
    exitCode: number;
    stdout: string;
    stderr: string;
  };
}

export interface SecretBroker {
  resolve(ref: string): { handle: string } | { error: "auth" };
}

export type IntakeListResult =
  | {
      outcome: "succeeded";
      tasks: IntakeTask[];
      listName: string;
      statuses: string[];
    }
  | { outcome: "unauthorized"; error: "unauthorized" }
  | { outcome: "unknown"; error: "unknown" };

export type IntakeCommentResult =
  | { outcome: "succeeded" }
  | { outcome: "unauthorized"; error: "unauthorized" }
  | { outcome: "unknown"; error: "unknown" };

export interface IntegrationBroker {
  upsert(key: string, body: unknown): { outcome: "succeeded" | "unknown" };
  reconcile(key: string): { outcome: "succeeded" | "failed" | "unknown" };
  dryRun(body: unknown): { writes: 0 };
  listOpen(listId: string): Promise<IntakeListResult>;
  comment(
    key: string,
    body: { taskId: string; text: string },
  ): Promise<IntakeCommentResult>;
}

export const waiverSchema = z
  .object({
    owner: z.string().min(1),
    rationale: z.string().min(1),
    compensatingControl: z.string().min(1),
    expiry: z.string().min(1),
    scope: z.string().min(1),
  })
  .strict();
