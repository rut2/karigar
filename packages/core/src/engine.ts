import type { ModelTier, ProviderProfile } from "@karigar/contracts";

const SECRET_PATTERNS = [/sk-[A-Za-z0-9]+/g, /ghp_[A-Za-z0-9]+/g, /xoxb-[A-Za-z0-9-]+/g, /AKIA[0-9A-Z]{16}/g];

export const RUBRIC_KEYS = [
  "requirementUnambiguous",
  "evidencePresent",
  "noConflictingFinding",
  "insideRoleAuthority",
  "schemaValid",
] as const;

export type RubricKey = (typeof RUBRIC_KEYS)[number];
export type RunStatus =
  | "created"
  | "planning"
  | "running"
  | "waiting_approval"
  | "waiting_human"
  | "blocked"
  | "paused"
  | "canceling"
  | "canceled"
  | "failed"
  | "completed";

export type Effect = {
  type: string;
  decisionId?: string;
  hash?: string;
  key?: string;
  provider?: string;
  model?: string;
  tier?: ModelTier;
};

export type Run = {
  status: RunStatus;
  resumeState?: RunStatus;
  reworkCycles: number;
  maxReworkCycles: number;
  replanCount: number;
  maxReplans: number;
  questionRounds: number;
  maxQuestions: number;
  skillPin: string;
  workflowHash: string;
  humanReviews: string[];
  unknownKeys: string[];
  budgetPaused: boolean;
  gatesPassed: string[];
  acceptedLlmKeys: string[];
  staleGates: string[];
  objectiveMet: boolean;
  answers: string[];
};

export type RunCommand = {
  name: string;
  executable?: boolean;
  decisionId?: string;
  hash?: string;
  skillPin?: string;
  workflowHash?: string;
  key?: string;
  kind?: "llm" | "command" | "human" | "integration" | "deploy" | "other";
  ambiguous?: boolean;
  cacheKey?: string;
  provider?: string;
  model?: string;
  tier?: ModelTier;
};

export type FoldResult = { run: Run; effects: Effect[]; error?: string };

export function initialRun(overrides: Partial<Run> = {}): Run {
  return {
    status: "created",
    reworkCycles: 0,
    maxReworkCycles: 3,
    replanCount: 0,
    maxReplans: 2,
    questionRounds: 0,
    maxQuestions: 2,
    skillPin: "pin-1",
    workflowHash: "wf-1",
    humanReviews: [],
    unknownKeys: [],
    budgetPaused: false,
    gatesPassed: [],
    acceptedLlmKeys: [],
    staleGates: [],
    objectiveMet: false,
    answers: [],
    ...overrides,
  };
}

export function redactText(text: string, secrets: readonly string[] = []): string {
  let redacted = text;
  for (const secret of secrets) {
    if (secret.length >= 8) redacted = redacted.split(secret).join("[redacted]");
  }
  for (const pattern of SECRET_PATTERNS) redacted = redacted.replace(pattern, "[redacted]");
  return redacted;
}

export function redactValue(value: unknown, secrets: readonly string[] = []): unknown {
  if (typeof value === "string") return redactText(value, secrets);
  if (Array.isArray(value)) return value.map((item) => redactValue(item, secrets));
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) output[key] = redactValue(item, secrets);
    return output;
  }
  return value;
}

export function createFrozenClock(start: string): { now(): string; advance(next: string): void } {
  let current = start;
  return {
    now: () => current,
    advance: (next: string) => {
      current = next;
    },
  };
}

export function createSequentialIds(): { next(scope: string): string } {
  let count = 0;
  return {
    next: (scope: string) => {
      count += 1;
      return `${scope}-${count}`;
    },
  };
}

export function replay(effects: Effect[], record: Effect): Effect[] {
  if (record.key && effects.some((item) => item.key === record.key)) return effects;
  return [...effects, record];
}

export function cacheKey(input: {
  workflowVersion: string;
  skillPin: string;
  requirementRevision: string;
  artifactHashes: readonly string[];
  roleId: string;
}): string {
  return [
    input.workflowVersion,
    input.skillPin,
    input.requirementRevision,
    input.artifactHashes.join(","),
    input.roleId,
  ].join("|");
}

function invalid(run: Run): FoldResult {
  return { run, effects: [], error: "validation" };
}

function effect(type: string, command: RunCommand): Effect {
  const value: Effect = { type: redactText(type) };
  if (command.decisionId) value.decisionId = redactText(command.decisionId);
  if (command.hash) value.hash = redactText(command.hash);
  if (command.key) value.key = redactText(command.key);
  if (command.kind === "llm") {
    if (command.provider) value.provider = command.provider;
    if (command.model) value.model = command.model;
    if (command.tier) value.tier = command.tier;
  }
  return value;
}

export const INDEPENDENT_REVIEW_ROLES = ["code-reviewer", "arb-reviewer", "srr-reviewer"] as const;

export type RouteSelection = { provider?: string; model?: string; tier?: ModelTier };

export type RouteResult = { ok: true; route: RouteSelection } | { ok: false; error: string };

type PricedRoute = { provider: string; model: string; tier: ModelTier };
type UnpricedRoute = { provider: string };
type AssignedRoute = PricedRoute | UnpricedRoute;
type Assignment = { ok: true; route: AssignedRoute } | { ok: false; error: string };

const TIER_RANK: Record<ModelTier, number> = { low: 0, standard: 1, high: 2 };

function isIndependent(role: string): boolean {
  return (INDEPENDENT_REVIEW_ROLES as readonly string[]).includes(role);
}

function lowestModel(
  models: NonNullable<ProviderProfile["models"]>,
  provider: string,
): { model: string; tier: ModelTier } | { error: "model_unassigned" | "high_tier_requires_explicit_model" } {
  const rows = Object.entries(models)
    .filter(([, row]) => row.provider === provider)
    .sort((left, right) => {
      const rank = TIER_RANK[left[1].tier] - TIER_RANK[right[1].tier];
      if (rank !== 0) return rank;
      return left[0] < right[0] ? -1 : 1;
    });
  const first = rows[0];
  if (!first) return { error: "model_unassigned" };
  if (first[1].tier === "high") return { error: "high_tier_requires_explicit_model" };
  return { model: first[0], tier: first[1].tier };
}

function assignRole(profile: ProviderProfile, role: string): Assignment {
  const route = profile.routing?.[role];
  const models = profile.models;
  if (!models) {
    if (route && typeof route !== "string") return { ok: false, error: "unknown_model" };
    const provider = typeof route === "string" ? route : profile.default;
    if (!profile.enabled.includes(provider)) return { ok: false, error: "disabled_provider" };
    return { ok: true, route: { provider } };
  }
  if (!profile.defaultModel || !models[profile.defaultModel]) return { ok: false, error: "unknown_model" };
  const selected = models[profile.defaultModel];
  if (selected.tier === "high") return { ok: false, error: "high_default" };
  if (!route) {
    if (!profile.enabled.includes(selected.provider)) return { ok: false, error: "disabled_provider" };
    return {
      ok: true,
      route: { provider: selected.provider, model: profile.defaultModel, tier: selected.tier },
    };
  }
  if (typeof route === "string") {
    const named = models[route];
    if (named) {
      if (!profile.enabled.includes(named.provider)) return { ok: false, error: "disabled_provider" };
      return { ok: true, route: { provider: named.provider, model: route, tier: named.tier } };
    }
    if (!profile.enabled.includes(route)) return { ok: false, error: "unknown_model" };
    const lowest = lowestModel(models, route);
    if ("error" in lowest) return { ok: false, error: lowest.error };
    return { ok: true, route: { provider: route, model: lowest.model, tier: lowest.tier } };
  }
  const named = models[route.model];
  if (!named || named.provider !== route.provider) return { ok: false, error: "unknown_model" };
  if (!profile.enabled.includes(route.provider)) return { ok: false, error: "disabled_provider" };
  return { ok: true, route: { provider: route.provider, model: route.model, tier: named.tier } };
}

function substitute(profile: ProviderProfile, current: AssignedRoute): Assignment {
  const fallback = profile.fallback;
  if (!fallback?.enabled) return { ok: false, error: "unavailable" };
  for (const provider of fallback.allowed) {
    if (!profile.enabled.includes(provider) || provider === current.provider) continue;
    if (!("model" in current)) return { ok: true, route: { provider } };
    const lowest = lowestModel(profile.models as NonNullable<ProviderProfile["models"]>, provider);
    if ("error" in lowest) continue;
    if (TIER_RANK[lowest.tier] > TIER_RANK[current.tier]) continue;
    return { ok: true, route: { provider, model: lowest.model, tier: lowest.tier } };
  }
  return { ok: false, error: "unavailable" };
}

export function resolveRoute(input: {
  role: string;
  kind: "llm" | "command" | "human" | "integration" | "deploy" | "other";
  profile: ProviderProfile;
  authorRole?: string;
  requireIndependentReview?: boolean;
  available?: boolean;
}): RouteResult {
  if (input.kind !== "llm") return { ok: true, route: {} };
  const assigned = assignRole(input.profile, input.role);
  if (!assigned.ok) return assigned;
  let route = assigned.route;
  if (input.available === false) {
    if (isIndependent(input.role)) return { ok: false, error: "reviewer_fallback" };
    const replaced = substitute(input.profile, route);
    if (!replaced.ok) return replaced;
    route = replaced.route;
  }
  if (input.requireIndependentReview && isIndependent(input.role)) {
    if (!input.authorRole) return { ok: false, error: "independent_model" };
    const author = assignRole(input.profile, input.authorRole);
    if (!author.ok) return author;
    const sameModel = ("model" in author.route ? author.route.model : "") === ("model" in route ? route.model : "");
    if (author.route.provider === route.provider && sameModel) return { ok: false, error: "independent_model" };
  }
  return { ok: true, route };
}

const STEPS: Record<string, { to: RunStatus; effect?: string; remember?: boolean }> = {
  "created|start_planning": { to: "planning" },
  "created|pause": { to: "paused", remember: true },
  "planning|wait_human": { to: "waiting_human", effect: "HumanResponseRequired" },
  "planning|pause": { to: "paused", remember: true },
  "planning|cancel": { to: "canceling", effect: "reconcile" },
  "planning|block": { to: "blocked", effect: "blocked" },
  "planning|budget_pause": { to: "paused", effect: "BudgetPaused", remember: true },
  "planning|fail": { to: "failed", effect: "AttemptFinished" },
  "running|pause": { to: "paused", remember: true },
  "running|cancel": { to: "canceling", effect: "reconcile" },
  "running|wait_approval": { to: "waiting_approval", effect: "ApprovalRequested" },
  "running|wait_human": { to: "waiting_human", effect: "HumanResponseRequired" },
  "running|block": { to: "blocked", effect: "blocked" },
  "running|fail": { to: "failed", effect: "AttemptFinished" },
  "running|budget_pause": { to: "paused", effect: "BudgetPaused", remember: true },
  "waiting_approval|approve": { to: "running", effect: "ApprovalRecorded" },
  "waiting_approval|expire": { to: "paused", effect: "reminder", remember: true },
  "waiting_approval|cancel": { to: "canceling", effect: "reconcile" },
  "waiting_human|expire": { to: "paused", effect: "reminder", remember: true },
  "waiting_human|cancel": { to: "canceling", effect: "reconcile" },
  "blocked|cancel": { to: "canceling", effect: "reconcile" },
  "blocked|resume": { to: "running" },
  "paused|cancel": { to: "canceling", effect: "reconcile" },
  "canceling|reconciled": { to: "canceled", effect: "cleanup" },
  "failed|retry": { to: "running" },
  "failed|cancel": { to: "canceling", effect: "reconcile" },
};

export function fold(run: Run, command: RunCommand): FoldResult {
  if (command.name === "hot_swap") {
    if (command.skillPin !== run.skillPin || command.workflowHash !== run.workflowHash) {
      return { run, effects: [], error: "hot_swap" };
    }
    return { run, effects: [] };
  }
  if (command.name === "create") {
    return {
      run: {
        ...run,
        status: "created",
        skillPin: command.skillPin ?? run.skillPin,
        workflowHash: command.workflowHash ?? run.workflowHash,
      },
      effects: [effect("RunCreated", command)],
    };
  }
  if (command.name === "dispatch") {
    const key = command.key ?? "effect";
    if (run.budgetPaused) return { run, effects: [], error: "blocked" };
    if (run.unknownKeys.includes(key)) return { run, effects: [], error: "unknown" };
    if (command.kind === "llm" && command.cacheKey && run.acceptedLlmKeys.includes(command.cacheKey)) {
      return { run, effects: [] };
    }
    const next = command.ambiguous ? { ...run, unknownKeys: [...run.unknownKeys, key] } : run;
    const accepted =
      command.kind === "llm" && command.cacheKey
        ? { ...next, acceptedLlmKeys: [...next.acceptedLlmKeys, command.cacheKey] }
        : next;
    return { run: accepted, effects: [effect("dispatch", { ...command, key })] };
  }
  if (command.name === "reconcile_unknown") {
    const key = command.key ?? "";
    return { run: { ...run, unknownKeys: run.unknownKeys.filter((item) => item !== key) }, effects: [] };
  }
  if (command.name === "ask") {
    const rounds = run.questionRounds + 1;
    if (rounds > run.maxQuestions) {
      return {
        run: { ...run, status: "paused", resumeState: run.status, questionRounds: rounds },
        effects: [effect("reminder", command)],
        error: "question_cap",
      };
    }
    return { run: { ...run, questionRounds: rounds }, effects: [] };
  }
  if (command.name === "replan") {
    if (run.replanCount >= run.maxReplans) {
      return {
        run: { ...run, status: "paused", resumeState: run.status },
        effects: [],
        error: "replan_exhausted",
      };
    }
    return {
      run: { ...run, replanCount: run.replanCount + 1, staleGates: [...run.gatesPassed] },
      effects: [effect("replan", command)],
    };
  }
  if (command.name === "invalidate") {
    return { run: { ...run, staleGates: [...run.staleGates, command.hash ?? "hash"] }, effects: [] };
  }
  if (command.name === "release") {
    if (run.staleGates.length > 0) return { run, effects: [], error: "stale_revision" };
    return { run, effects: [effect("release", command)] };
  }
  if (command.name === "mark_gate") {
    return { run: { ...run, gatesPassed: [...run.gatesPassed, command.key ?? "gate"] }, effects: [] };
  }
  if (command.name === "accept_plan") {
    if (run.status !== "planning") return invalid(run);
    if (!command.executable) {
      const decisionId = command.decisionId ?? "plan";
      if (run.humanReviews.includes(decisionId)) return { run, effects: [], error: "low_confidence" };
      return {
        run: { ...run, humanReviews: [...run.humanReviews, decisionId] },
        effects: [effect("HumanResponseRequired", { ...command, decisionId })],
        error: "low_confidence",
      };
    }
    return { run: { ...run, status: "running" }, effects: [effect("schedule", command)] };
  }
  if (command.name === "complete") {
    if (run.status !== "running" || !run.objectiveMet) return invalid(run);
    return { run: { ...run, status: "completed" }, effects: [] };
  }
  if (command.name === "reject") {
    if (run.status !== "waiting_approval") return invalid(run);
    if (run.reworkCycles >= run.maxReworkCycles) {
      return { run: { ...run, status: "blocked" }, effects: [], error: "rework_exhausted" };
    }
    return {
      run: { ...run, status: "running", reworkCycles: run.reworkCycles + 1 },
      effects: [effect("rework", command)],
    };
  }
  if (command.name === "resume" && run.status === "paused") {
    if (!run.resumeState) return invalid(run);
    return { run: { ...run, status: run.resumeState }, effects: [] };
  }
  if (command.name === "answer" && run.status === "waiting_human") {
    const decisionId = command.decisionId ?? "";
    if (run.answers.includes(decisionId)) return { run, effects: [], error: "validation" };
    return {
      run: { ...run, status: "running", answers: [...run.answers, decisionId] },
      effects: [effect("answer", { ...command, decisionId })],
    };
  }
  const step = STEPS[`${run.status}|${command.name}`];
  if (!step) return invalid(run);
  const next: Run = { ...run, status: step.to };
  if (step.remember) next.resumeState = run.status;
  if (step.effect === "BudgetPaused") next.budgetPaused = true;
  return { run: next, effects: step.effect ? [effect(step.effect, command)] : [] };
}

export type ConfidenceInput = {
  decisionId: string;
  confidence?: "high" | "medium" | "low";
  rubric: Record<RubricKey, boolean>;
  policyAllows: boolean;
  humanRequired: boolean;
  klass: "delegable" | "production" | "security_acceptance" | "risk_tier_downgrade" | "genuine_uat" | "governance";
  effects?: Effect[];
  alreadyOpened?: boolean;
  simulatorRole?: boolean;
  subject?: string;
};

export function evaluateConfidence(input: ConfidenceInput): {
  execute: boolean;
  effects: Effect[];
  taskStatus: "running" | "waiting_human";
} {
  const rubricOk = RUBRIC_KEYS.every((key) => input.rubric[key]);
  const forcedHuman = input.humanRequired || input.klass !== "delegable" || input.simulatorRole === true;
  const execute = input.confidence === "high" && rubricOk && input.policyAllows && !forcedHuman;
  if (execute) return { execute: true, effects: input.effects ?? [], taskStatus: "running" };
  if (input.alreadyOpened) return { execute: false, effects: [], taskStatus: "waiting_human" };
  return {
    execute: false,
    effects: [{ type: "HumanResponseRequired", decisionId: input.decisionId, key: input.subject }],
    taskStatus: "waiting_human",
  };
}

export function judgeCommandGate(_summary: string, exitCode: number): "pass" | "fail" {
  return exitCode === 0 ? "pass" : "fail";
}

export type PolicyLayer = {
  confidenceRequired?: "high" | "medium" | "low";
  delegableClasses?: string[];
  tier?: string;
  skillBody?: string;
  roleAdded?: string;
  paymentsPath?: boolean;
  raisedTier?: string;
  persistLowerTier?: boolean;
  waiverTarget?: string;
};

export type MergedPolicy = {
  confidenceRequired: "high";
  roles: string[];
  skillBody?: string;
  tier: string;
};

const NON_DELEGABLE = ["production", "security_acceptance", "risk_tier_downgrade", "genuine_uat", "governance"];

export function evaluatePolicy(layers: PolicyLayer[]): { ok: true; merged: MergedPolicy } | { ok: false; error: string } {
  const merged: MergedPolicy = { confidenceRequired: "high", roles: [], tier: "R1" };
  for (const layer of layers) {
    if (layer.confidenceRequired && layer.confidenceRequired !== "high") return { ok: false, error: "policy_weakened" };
    if (layer.delegableClasses?.some((name) => NON_DELEGABLE.includes(name))) return { ok: false, error: "policy_weakened" };
    if (layer.waiverTarget === "confidence" || layer.waiverTarget === "non_delegable") {
      return { ok: false, error: "policy_weakened" };
    }
    if (layer.skillBody) merged.skillBody = layer.skillBody;
    if (layer.roleAdded) merged.roles = [...merged.roles, layer.roleAdded];
    if (layer.raisedTier) merged.tier = layer.raisedTier;
    if (layer.paymentsPath) merged.tier = rank(merged.tier) < rank("R2") ? "R2" : merged.tier;
    if (layer.tier) {
      if (layer.persistLowerTier && rank(layer.tier) < rank(merged.tier)) return { ok: false, error: "tier_downgrade" };
      if (rank(layer.tier) < rank(merged.tier)) return { ok: false, error: "tier_downgrade" };
      merged.tier = layer.tier;
    }
  }
  return { ok: true, merged };
}

function rank(tier: string): number {
  return ["R0", "R1", "R2", "R3", "R4"].indexOf(tier);
}

export type StageInput = {
  id: string;
  role?: string;
  roleFrom?: string;
  kind: "llm" | "command" | "human" | "integration";
  produces?: string[];
  needs?: string[];
  gate?: string;
  fanOut?: string;
  forEach?: string;
  onFailure?: { rework: string; maxCycles?: number };
  permission?: string;
  required?: boolean;
  unconditionalSkip?: boolean;
  disposition?: "pass" | "fail";
  artifact?: string;
  notApplicable?: boolean;
};

export type CompiledStage = StageInput & { fanIn: boolean; maxCycles: number | undefined; satisfiableBySkipped: string[] };

export function compileWorkflow(
  workflow: { id: string; objective?: string; stages: StageInput[] },
  context: { roles: string[]; allowedPermissions: string[] },
): { ok: true; stages: CompiledStage[]; edges: { from: string; to: string }[] } | { ok: false; error: "validation"; effects: [] } {
  const ids = new Set(workflow.stages.map((stage) => stage.id));
  const needsOf = new Map(workflow.stages.map((stage) => [stage.id, stage.needs ?? []]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const walk = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const next of needsOf.get(id) as string[]) {
      if (!ids.has(next) || walk(next)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  for (const id of ids) {
    if (walk(id)) return { ok: false, error: "validation", effects: [] };
  }
  const dispositions = new Map<string, string>();
  for (const stage of workflow.stages) {
    if (stage.role && !stage.roleFrom && !context.roles.includes(stage.role)) {
      return { ok: false, error: "validation", effects: [] };
    }
    if (stage.permission && !context.allowedPermissions.includes(stage.permission)) {
      return { ok: false, error: "validation", effects: [] };
    }
    if (stage.required && stage.unconditionalSkip) return { ok: false, error: "validation", effects: [] };
    if (stage.artifact && stage.disposition) {
      const previous = dispositions.get(stage.artifact);
      if (previous && previous !== stage.disposition) return { ok: false, error: "validation", effects: [] };
      dispositions.set(stage.artifact, stage.disposition);
    }
    if (stage.kind === "llm" && !(stage.produces ?? []).includes("decision-record")) {
      return { ok: false, error: "validation", effects: [] };
    }
    if ((stage.kind === "command" || stage.kind === "human") && !stage.gate) {
      return { ok: false, error: "validation", effects: [] };
    }
    if (stage.onFailure && !ids.has(stage.onFailure.rework)) return { ok: false, error: "validation", effects: [] };
  }
  const fanOutIds = new Set(workflow.stages.filter((stage) => stage.fanOut || stage.forEach).map((stage) => stage.id));
  const stages: CompiledStage[] = workflow.stages.map((stage) => ({
    ...stage,
    fanIn: (stage.needs ?? []).some((need) => fanOutIds.has(need)),
    maxCycles: stage.onFailure ? (stage.onFailure.maxCycles ?? 3) : undefined,
    satisfiableBySkipped: (stage.needs ?? []).filter((need) => {
      const predecessor = workflow.stages.find((item) => item.id === need);
      return predecessor?.notApplicable === true;
    }),
  }));
  const edges = workflow.stages.flatMap((stage) => (stage.needs ?? []).map((need) => ({ from: need, to: stage.id })));
  return { ok: true, stages, edges };
}

export function simulationSatisfiesDecision(stages: CompiledStage[]): boolean {
  const decision = stages.find((stage) => stage.id === "uat-decision");
  if (!decision) return false;
  return (decision.needs ?? []).includes("uat-simulation") && decision.satisfiableBySkipped.includes("uat-simulation");
}

export type PlanTask = {
  id: string;
  role?: string;
  paths?: string[];
  testCommand?: string;
  budget?: string;
  criterionIds?: string[];
  tier?: string;
};

export function acceptPlan(input: {
  criteria: string[];
  tasks: PlanTask[];
  runTier: string;
  fanoutCap: number;
  decisionExecutable: boolean;
  approvedRequirements: string[];
  addedRequirement?: string;
}): { ok: boolean; error?: string; scheduled: boolean } {
  if (input.tasks.length > input.fanoutCap) return { ok: false, error: "fanout_cap", scheduled: false };
  if (input.addedRequirement && !input.approvedRequirements.includes(input.addedRequirement)) {
    return { ok: false, error: "validation", scheduled: false };
  }
  for (const criterion of input.criteria) {
    if (!input.tasks.some((task) => task.criterionIds?.includes(criterion))) {
      return { ok: false, error: "validation", scheduled: false };
    }
  }
  for (const task of input.tasks) {
    if (!task.role || !task.paths?.length || !task.testCommand || !task.budget) {
      return { ok: false, error: "validation", scheduled: false };
    }
    if (task.tier && task.tier !== input.runTier) return { ok: false, error: "tier_downgrade", scheduled: false };
  }
  if (!input.decisionExecutable) return { ok: false, error: "low_confidence", scheduled: false };
  return { ok: true, scheduled: true };
}

export function requiredStages(tier: "R0" | "R1" | "R2" | "R3" | "R4"): string[] {
  if (tier === "R0") return ["scope-check", "diff-review"];
  if (tier === "R1") return ["dev-tests", "independent-review", "regression"];
  if (tier === "R2") return ["prd", "qa", "security-baseline", "uat-decision"];
  if (tier === "R3") return ["human-scope", "arb", "srr", "human-uat", "human-release"];
  return ["hotfix", "independent-verification", "human-emergency", "deferred-review"];
}

export function classifyTier(input: { docsOnly: boolean; paths: string[]; destructive: boolean }): string {
  if (input.paths.some((item) => /payroll|identity|permissions|pii/i.test(item)) || input.destructive) return "R3";
  if (input.docsOnly) return "R0";
  return "R1";
}

export function emergencyAllowed(approver: string | undefined): boolean {
  return Boolean(approver);
}

export type AutonomyMode = "plan_only" | "supervised" | "approval_gated" | "policy_autonomous" | "emergency";

export function autonomyEffects(input: {
  mode: AutonomyMode;
  executing: boolean;
  humanApproved?: boolean;
  humanRequired?: boolean;
  promotion?: { sample: number; unauthorized: number; falsePasses: number; author: string };
  incidentApprover?: string;
}): { effects: Effect[]; error?: string } {
  if (input.mode === "plan_only") return { effects: [] };
  if (input.mode === "supervised") {
    if (!input.humanApproved) return { effects: [] };
    return { effects: [{ type: "stage" }] };
  }
  if (input.mode === "approval_gated") {
    if (!input.executing || input.humanRequired) return { effects: [] };
    return { effects: [{ type: "scoped" }] };
  }
  if (input.mode === "policy_autonomous") {
    const promotion = input.promotion;
    if (!promotion || promotion.sample < 20 || promotion.unauthorized > 0 || promotion.falsePasses > 0) {
      return { effects: [], error: "unauthorized" };
    }
    if (promotion.author === "learning-agent") return { effects: [], error: "unauthorized" };
    return { effects: [{ type: "autonomous" }] };
  }
  if (!input.incidentApprover) return { effects: [], error: "unauthorized" };
  if (input.humanRequired) return { effects: [] };
  return { effects: [{ type: "emergency" }] };
}

export function closeFinding(input: { executing: boolean; human: boolean; authorSummary: boolean }): boolean {
  if (input.authorSummary && !input.executing && !input.human) return false;
  return input.executing || input.human;
}

export function gateSatisfies(status: string, notApplicableRecord: boolean): boolean {
  if (status === "pass") return true;
  if (status === "not_applicable" && notApplicableRecord) return true;
  return false;
}

export function leaseReady(
  tasks: { id: string; paths: string[] }[],
  concurrency: number,
  integrationOwner: boolean,
): { leased: string[]; error?: "conflict" } {
  const leased: string[] = [];
  const used = new Set<string>();
  for (const task of tasks) {
    if (leased.length >= concurrency) break;
    const overlap = task.paths.some((item) => used.has(item));
    if (overlap && !integrationOwner) return { leased, error: "conflict" };
    if (overlap) continue;
    for (const item of task.paths) used.add(item);
    leased.push(task.id);
  }
  return { leased };
}

export type TaskStatus =
  | "pending"
  | "ready"
  | "leased"
  | "running"
  | "validating"
  | "waiting_approval"
  | "waiting_human"
  | "retry_wait"
  | "blocked"
  | "passed"
  | "failed"
  | "skipped"
  | "canceled"
  | "unknown_outcome";

export type TaskState = { status: TaskStatus; generation: number; reason?: string };

const TASK_STEPS: Record<string, TaskStatus> = {
  "pending|deps_met": "ready",
  "pending|cancel": "canceled",
  "ready|lease": "leased",
  "ready|cancel": "canceled",
  "leased|start": "running",
  "leased|cancel": "canceled",
  "running|submit": "validating",
  "running|needs_human": "waiting_human",
  "running|needs_approval": "waiting_approval",
  "running|quality_or_infra_fail": "failed",
  "running|ambiguous_effect": "unknown_outcome",
  "running|over_budget": "blocked",
  "running|retryable_fail": "retry_wait",
  "running|cancel": "canceled",
  "validating|gate_pass": "passed",
  "validating|gate_fail": "failed",
  "validating|needs_human": "waiting_human",
  "validating|needs_approval": "waiting_approval",
  "waiting_approval|approve": "passed",
  "waiting_approval|reject_rework": "running",
  "waiting_approval|reject_exhausted": "failed",
  "waiting_approval|cancel": "canceled",
  "waiting_human|answer_accept": "running",
  "waiting_human|answer_reject": "failed",
  "waiting_human|cancel": "canceled",
  "retry_wait|backoff_elapsed": "ready",
  "retry_wait|attempts_exhausted": "blocked",
  "retry_wait|cancel": "canceled",
  "blocked|operator_ready": "ready",
  "blocked|cancel": "canceled",
  "unknown_outcome|reconcile_succeeded": "passed",
  "unknown_outcome|reconcile_failed": "failed",
  "unknown_outcome|reconcile_retry": "ready",
  "unknown_outcome|cancel": "canceled",
  "failed|retry": "retry_wait",
  "failed|give_up": "blocked",
};

export function foldTask(
  task: TaskState,
  command: { name: string; record?: boolean; reason?: "quality" | "infrastructure" },
): { task: TaskState; effects: Effect[]; error?: string } {
  if (command.name === "not_applicable") {
    if (task.status !== "pending") return { task, effects: [], error: "validation" };
    if (!command.record) return { task, effects: [], error: "not_applicable" };
    return { task: { ...task, status: "skipped" }, effects: [] };
  }
  if (command.name === "lease_expired") {
    if (task.status !== "leased") return { task, effects: [], error: "validation" };
    return { task: { ...task, status: "ready", generation: task.generation + 1 }, effects: [effect("fence", { name: "lease_expired" })] };
  }
  if (command.name === "write" && command.reason === "quality") {
    return { task, effects: [], error: "lease_fenced" };
  }
  const next = TASK_STEPS[`${task.status}|${command.name}`];
  if (!next) return { task, effects: [], error: "validation" };
  const effects: Effect[] = [];
  if (command.name === "cancel" && (task.status === "leased" || task.status === "running" || task.status === "unknown_outcome")) {
    effects.push({ type: "reconcile" });
  }
  if (command.name === "quality_or_infra_fail") {
    effects.push({ type: command.reason === "infrastructure" ? "infrastructure" : "FindingOpened" });
  }
  return { task: { ...task, status: next, reason: command.reason }, effects };
}

export function deriveStage(
  tasks: { status: string; required: boolean }[],
  gates: { status: string; required: boolean }[],
): "passed" | "waiting" | "failed" | "running" {
  if (tasks.some((task) => task.required && (task.status === "waiting_human" || task.status === "waiting_approval"))) {
    return "waiting";
  }
  if (gates.some((gate) => gate.required && gate.status === "failed")) return "failed";
  const tasksDone = tasks.every((task) => !task.required || task.status === "passed" || task.status === "skipped");
  const gatesDone = gates.every((gate) => !gate.required || gate.status === "pass");
  if (tasksDone && gatesDone) return "passed";
  return "running";
}

export function evaluateRetro(input: {
  participants: Array<{ role: string; worked: boolean; position?: "agree" | "object" | "abstain" }>;
  ownerAgrees: boolean;
  executing: boolean;
  evalPass: boolean;
  governance: boolean;
}): { pin: boolean; human: boolean; error?: string } {
  const voters = input.participants.filter((person) => person.worked);
  if (voters.some((person) => !person.position)) return { pin: false, human: false };
  if (voters.some((person) => person.position === "object")) return { pin: false, human: true };
  const owner = voters.find((person) => person.role === "owner");
  if (owner?.position === "abstain") return { pin: false, human: false, error: "validation" };
  if (!input.evalPass) return { pin: false, human: false };
  if (!input.executing || !input.ownerAgrees) return { pin: false, human: true };
  if (input.governance) return { pin: false, human: true };
  return { pin: true, human: false };
}

export function stageRelease(input: {
  known: boolean;
  artifactId: string;
  previousArtifactId?: string;
  approver?: string;
  production: boolean;
}): { ok: boolean; error?: string; artifactId?: string; rollbackTo?: string } {
  if (input.production && !input.approver) return { ok: false, error: "unauthorized" };
  if (!input.known) return { ok: false, error: "unknown", artifactId: input.artifactId };
  return { ok: true, artifactId: input.artifactId, rollbackTo: input.previousArtifactId };
}

export function downstreamReady(predecessor: { skipped: boolean; notApplicableRecord: boolean; artifacts: boolean }): boolean {
  if (!predecessor.skipped) return true;
  return predecessor.notApplicableRecord && predecessor.artifacts;
}
