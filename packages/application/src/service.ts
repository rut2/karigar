import type { ModelTier, ProviderProfile } from "@karigar/contracts";
import {
  evaluateRetro,
  fold as coreFold,
  initialRun,
  resolveRoute,
  type Effect,
  type Run,
  type RunCommand,
} from "@karigar/core";

export type AnswerNote = { decisionId: string; text: string };

export type StoredRun = {
  id: string;
  projectId: string;
  run: Run;
  requirement: string;
  workflowHash: string;
  skillPin: string;
  authorAttemptId?: string;
  answerNotes?: AnswerNote[];
};

export type StateStore = {
  commit(record: StoredRun, outbox: Effect[]): { ok: true } | { ok: false; error: "unknown" };
  read(id: string): StoredRun | undefined;
  version(): number;
  readSprint(): SprintState | undefined;
  commitSprint(state: SprintState): { ok: true } | { ok: false; error: "unknown" };
};

export type ModelRoute = { provider?: string; model?: string; tier?: ModelTier };

export type RuntimePort = {
  execute(key: string, route?: ModelRoute): void;
  reconcile(key: string): { outcome: "succeeded" | "failed" | "unknown" };
  calls: string[];
};

export type IntegrationPort = {
  upsert(key: string): void;
  calls: string[];
};

export type CeremonyNote = {
  ceremonyId: string;
  type: string;
  note: string;
  facilitator?: string;
  participantIds?: string[];
  status?: "draft" | "recorded";
  evidenceRefs?: string[];
  position?: string;
};

export type SprintProposal = {
  id: string;
  reason: string;
  state: "waiting_human";
};

export type QueuedRequirement = {
  id: string;
  text: string;
  startedRunId?: string;
  roleId?: string;
};

export type ProjectBudget = {
  currency: string;
  maxKnownCost: number;
  unknownCostPolicy: "pause-before-new-task";
  lastReportedCost?: number;
};

export type RoleBudget = ProjectBudget & { roleId: string };

export type WakeMark = {
  window: number;
  queueId: string;
  result: "started" | "active" | "waiting" | "same-window" | "idle";
};

export type SprintState = {
  sprintId: string;
  goal: string;
  ceremonies: CeremonyNote[];
  activePin: string;
  nextPin: string;
  pending: SprintProposal[];
  backlog: QueuedRequirement[];
  budget?: ProjectBudget;
  roleBudgets: RoleBudget[];
  mission?: string;
  wakeMinutes?: number;
  wakeRole?: string;
  wakeWindow?: number;
  lastWake?: WakeMark;
};

export type WakeTickResult = {
  ok: boolean;
  error?: string;
  result: "off" | WakeMark["result"];
  runId?: string;
};

export type ApplicationDeps = {
  store: StateStore;
  runtime: RuntimePort;
  integration: IntegrationPort;
  shared: boolean;
  actor?: string;
  approvers: string[];
  allowProductionDeployment: boolean;
  dryRun?: boolean;
  fold?: typeof coreFold;
  sprint?: Partial<SprintState>;
  routeProfile?: ProviderProfile;
  requireIndependentReview?: boolean;
  roles?: readonly string[];
};

export type CommandResult = { ok: boolean; error?: string; run?: StoredRun; effects: Effect[] };

const ACTOR_COMMANDS = new Set(["approve", "reject", "answer", "pinSkills"]);

function blankSprint(source?: Partial<SprintState>): SprintState {
  return {
    sprintId: source?.sprintId ?? "SPR-1",
    goal: source?.goal ?? "",
    ceremonies: source?.ceremonies?.map((item) => ({ ...item })) ?? [],
    activePin: source?.activePin ?? "",
    nextPin: source?.nextPin ?? "",
    pending: source?.pending?.map((item) => ({ ...item })) ?? [],
    backlog: source?.backlog?.map((item) => ({ ...item })) ?? [],
    budget: source?.budget ? { ...source.budget } : undefined,
    roleBudgets: source?.roleBudgets?.map((item) => ({ ...item })) ?? [],
    mission: source?.mission,
    wakeMinutes: source?.wakeMinutes,
    wakeRole: source?.wakeRole,
    wakeWindow: source?.wakeWindow,
    lastWake: source?.lastWake ? { ...source.lastWake } : undefined,
  };
}

function upsertRoleBudget(list: RoleBudget[], next: RoleBudget): RoleBudget[] {
  if (!list.some((item) => item.roleId === next.roleId)) return [...list, next];
  return list.map((item) => (item.roleId === next.roleId ? { ...next, lastReportedCost: item.lastReportedCost } : item));
}

function classifyRun(status: Run["status"]): "waiting" | "active" | "done" {
  if (status === "waiting_human" || status === "waiting_approval") return "waiting";
  if (status === "completed" || status === "canceled" || status === "failed") return "done";
  return "active";
}

function stampedRoute(item: Effect): ModelRoute | undefined {
  if (!item.provider && !item.model && !item.tier) return undefined;
  return { provider: item.provider, model: item.model, tier: item.tier };
}

function proposalReason(input: Parameters<typeof evaluateRetro>[0]): string {
  if (input.governance) return "governance";
  if (input.participants.some((person) => person.position === "object")) return "objection";
  return "human";
}

export function createApplication(deps: ApplicationDeps) {
  const fold = deps.fold ?? coreFold;
  const sprintState = blankSprint(deps.store.readSprint() ?? deps.sprint);

  function snapshot(): SprintState {
    return {
      sprintId: sprintState.sprintId,
      goal: sprintState.goal,
      ceremonies: sprintState.ceremonies.map((item) => ({ ...item })),
      activePin: sprintState.activePin,
      nextPin: sprintState.nextPin,
      pending: sprintState.pending.map((item) => ({ ...item })),
      backlog: sprintState.backlog.map((item) => ({ ...item })),
      budget: sprintState.budget ? { ...sprintState.budget } : undefined,
      roleBudgets: sprintState.roleBudgets.map((item) => ({ ...item })),
      mission: sprintState.mission,
      wakeMinutes: sprintState.wakeMinutes,
      wakeRole: sprintState.wakeRole,
      wakeWindow: sprintState.wakeWindow,
      lastWake: sprintState.lastWake ? { ...sprintState.lastWake } : undefined,
    };
  }

  function remember(next: SprintState): { ok: true; sprint: SprintState } | { ok: false; error: string } {
    if (deps.dryRun) return { ok: true, sprint: next };
    const committed = deps.store.commitSprint(next);
    if (!committed.ok) return { ok: false, error: committed.error };
    sprintState.backlog = next.backlog;
    sprintState.budget = next.budget;
    sprintState.roleBudgets = next.roleBudgets;
    sprintState.mission = next.mission;
    sprintState.wakeMinutes = next.wakeMinutes;
    sprintState.wakeRole = next.wakeRole;
    sprintState.wakeWindow = next.wakeWindow;
    sprintState.lastWake = next.lastWake;
    sprintState.goal = next.goal;
    sprintState.ceremonies = next.ceremonies;
    return { ok: true, sprint: snapshot() };
  }

  function latestRun(): StoredRun | undefined {
    const version = deps.store.version();
    for (let n = version; n >= 1; n -= 1) {
      const found = deps.store.read(`run-${n}`);
      if (found) return found;
    }
    return undefined;
  }

  function startRun(requirement: string): CommandResult {
    const id = `run-${deps.store.version() + 1}`;
    const created = fold(initialRun(), {
      name: "create",
      skillPin: sprintState.activePin,
      workflowHash: "feature",
    });
    const stored: StoredRun = {
      id,
      projectId: "local",
      run: created.run,
      requirement,
      workflowHash: "feature",
      skillPin: sprintState.activePin,
    };
    if (deps.dryRun) return { ok: true, run: stored, effects: created.effects };
    const committed = deps.store.commit(stored, [...created.effects]);
    if (!committed.ok) return { ok: false, error: committed.error, effects: [] };
    return { ok: true, run: stored, effects: created.effects };
  }

  function finishWake(mark: WakeMark): WakeTickResult {
    if (deps.dryRun) return { ok: true, result: mark.result };
    const saved = remember({ ...snapshot(), lastWake: mark });
    if (!saved.ok) return { ok: false, error: saved.error, result: mark.result };
    return { ok: true, result: mark.result };
  }

  function budgetFor(roleId?: string): ProjectBudget | undefined {
    if (roleId) {
      const role = sprintState.roleBudgets.find((item) => item.roleId === roleId);
      if (role) return role;
    }
    return sprintState.budget;
  }

  function pausesForCost(kind: string, knownCost: number | undefined, roleId?: string): boolean {
    const budget = budgetFor(roleId);
    if (!budget || kind !== "llm") return false;
    if (knownCost === undefined) return true;
    return knownCost > budget.maxKnownCost;
  }

  function recordCost(roleId: string | undefined, knownCost: number | undefined): { ok: true } | { ok: false; error: string } {
    if (knownCost === undefined || deps.dryRun) return { ok: true };
    const applied = budgetFor(roleId);
    if (!applied) return { ok: true };
    if (roleId && sprintState.roleBudgets.some((item) => item.roleId === roleId)) {
      return remember({
        ...snapshot(),
        roleBudgets: sprintState.roleBudgets.map((item) =>
          item.roleId === roleId ? { ...item, lastReportedCost: knownCost } : item,
        ),
      });
    }
    return remember({ ...snapshot(), budget: { ...applied, lastReportedCost: knownCost } });
  }

  function pipeline(id: string, command: RunCommand, name: string): CommandResult {
    if (ACTOR_COMMANDS.has(name) && deps.shared && !deps.actor) {
      return { ok: false, error: "missing_actor", effects: [] };
    }
    const current = deps.store.read(id);
    if (!current) return { ok: false, error: "validation", effects: [] };
    if (command.workflowHash && command.workflowHash !== current.workflowHash) {
      return { ok: false, error: "hot_swap", effects: [] };
    }
    if (command.skillPin && command.skillPin !== current.skillPin) {
      return { ok: false, error: "hot_swap", effects: [] };
    }
    if (name === "approve" && deps.actor && !deps.approvers.includes(deps.actor)) {
      return { ok: false, error: "unauthorized", effects: [] };
    }
    if (name === "approve" && current.authorAttemptId && command.key === current.authorAttemptId) {
      return { ok: false, error: "unauthorized", effects: [] };
    }
    if (name === "approve" && command.kind === "deploy" && !deps.allowProductionDeployment) {
      return { ok: false, error: "unauthorized", effects: [] };
    }
    if (name === "approve" && command.hash && current.run.staleGates.includes(command.hash)) {
      return { ok: false, error: "stale_revision", effects: [] };
    }
    const folded = fold(current.run, command);
    if (deps.dryRun) return { ok: !folded.error, error: folded.error, run: current, effects: folded.effects };
    if (folded.error && folded.effects.length === 0 && folded.run === current.run) {
      return { ok: false, error: folded.error, effects: [] };
    }
    const next: StoredRun = { ...current, run: folded.run };
    const committed = deps.store.commit(next, folded.effects);
    if (!committed.ok) return { ok: false, error: committed.error, effects: [] };
    for (const item of folded.effects) {
      if (item.type === "dispatch" || item.type === "release") {
        deps.runtime.execute(item.key ?? item.hash ?? item.type, stampedRoute(item));
        deps.integration.upsert(item.key ?? item.hash ?? item.type);
      }
    }
    return { ok: !folded.error, error: folded.error, run: next, effects: folded.effects };
  }

  return {
    run(input: { projectId: string; requirement: string; workflowHash: string; skillPin: string }): CommandResult {
      const id = `run-${deps.store.version() + 1}`;
      const created = fold(initialRun(), { name: "create", skillPin: input.skillPin, workflowHash: input.workflowHash });
      const stored: StoredRun = {
        id,
        projectId: input.projectId,
        run: created.run,
        requirement: input.requirement,
        workflowHash: input.workflowHash,
        skillPin: input.skillPin,
      };
      if (deps.dryRun) return { ok: true, run: stored, effects: created.effects };
      const existing = [...created.effects];
      const committed = deps.store.commit(stored, existing);
      if (!committed.ok) return { ok: false, error: committed.error, effects: [] };
      return { ok: true, run: stored, effects: existing };
    },
    approve(id: string, hash: string, opts: { workflowHash?: string; skillPin?: string; production?: boolean; attemptId?: string } = {}) {
      return pipeline(
        id,
        {
          name: "approve",
          hash,
          workflowHash: opts.workflowHash,
          skillPin: opts.skillPin,
          kind: opts.production ? "deploy" : "other",
          key: opts.attemptId,
        },
        "approve",
      );
    },
    reject(id: string) {
      return pipeline(id, { name: "reject" }, "reject");
    },
    answer(id: string, decisionId: string, text?: string) {
      const result = pipeline(id, { name: "answer", decisionId }, "answer");
      const note = (text ?? "").trim();
      if (!result.ok || !result.run || !note || deps.dryRun) return result;
      const next: StoredRun = {
        ...result.run,
        answerNotes: [...(result.run.answerNotes ?? []), { decisionId, text: note }],
      };
      const committed = deps.store.commit(next, []);
      if (!committed.ok) return { ok: false, error: committed.error, effects: result.effects };
      return { ...result, run: next };
    },
    pause(id: string) {
      return pipeline(id, { name: "pause" }, "pause");
    },
    resume(id: string) {
      return pipeline(id, { name: "resume" }, "resume");
    },
    cancel(id: string) {
      return pipeline(id, { name: "cancel" }, "cancel");
    },
    dispatch(
      id: string,
      input: {
        key: string;
        role: string;
        kind: "llm" | "command" | "human" | "integration";
        cacheKey?: string;
        authorRole?: string;
        available?: boolean;
        knownCost?: number;
      },
    ): CommandResult {
      if (!deps.store.read(id)) return { ok: false, error: "validation", effects: [] };
      const noted = recordCost(input.role, input.knownCost);
      if (!noted.ok) return { ok: false, error: noted.error, effects: [] };
      if (pausesForCost(input.kind, input.knownCost, input.role)) {
        return pipeline(id, { name: "budget_pause" }, "budget_pause");
      }
      let provider: string | undefined;
      let model: string | undefined;
      let tier: ModelTier | undefined;
      if (input.kind === "llm" && deps.routeProfile) {
        const resolved = resolveRoute({
          role: input.role,
          kind: input.kind,
          profile: deps.routeProfile,
          authorRole: input.authorRole,
          requireIndependentReview: deps.requireIndependentReview,
          available: input.available,
        });
        if (!resolved.ok) return { ok: false, error: resolved.error, effects: [] };
        provider = resolved.route.provider;
        model = resolved.route.model;
        tier = resolved.route.tier;
      }
      return pipeline(
        id,
        {
          name: "dispatch",
          key: input.key,
          kind: input.kind,
          cacheKey: input.cacheKey,
          provider,
          model,
          tier,
        },
        "dispatch",
      );
    },
    retry(id: string) {
      const current = deps.store.read(id);
      if (!current) return { ok: false, error: "validation", effects: [] };
      for (const key of current.run.unknownKeys) deps.runtime.reconcile(key);
      if (current.run.unknownKeys.length > 0) {
        return { ok: false, error: "unknown", effects: [] };
      }
      return pipeline(id, { name: "retry" }, "retry");
    },
    ceremony(record: { type: string; empty?: boolean; goal?: string; position?: string }) {
      const key = record.empty ? "no new evidence" : record.type;
      const note: CeremonyNote = {
        ceremonyId: `CER-${sprintState.ceremonies.length + 1}`,
        type: record.type,
        note: key,
      };
      if (record.position) note.position = record.position;
      const next: SprintState = {
        ...snapshot(),
        ceremonies: [...sprintState.ceremonies, note],
        goal: record.goal ?? sprintState.goal,
      };
      if (deps.dryRun) {
        return { ok: true, effects: [{ type: "CeremonyRecorded", key }] as Effect[], sprint: next };
      }
      const committed = deps.store.commitSprint(next);
      if (!committed.ok) return { ok: false, error: committed.error, effects: [] as Effect[] };
      sprintState.ceremonies.push(note);
      if (record.goal) sprintState.goal = record.goal;
      return { ok: true, effects: [{ type: "CeremonyRecorded", key }] as Effect[], sprint: snapshot() };
    },
    pinSkills(input: Parameters<typeof evaluateRetro>[0], proposal?: { id: string }) {
      if (deps.shared && !deps.actor) return { ok: false, error: "missing_actor", effects: [] as Effect[] };
      const result = evaluateRetro(input);
      if (!result.pin) {
        if (result.human && proposal) {
          sprintState.pending.push({ id: proposal.id, reason: proposalReason(input), state: "waiting_human" });
        }
        return { ok: false, error: result.error ?? "low_confidence", effects: [] as Effect[], sprint: snapshot() };
      }
      sprintState.nextPin = "next-sprint-only";
      return { ok: true, effects: [{ type: "SkillPinned" }] as Effect[], sprint: snapshot() };
    },
    status(id: string) {
      return deps.store.read(id);
    },
    graph(id: string) {
      const stored = deps.store.read(id);
      return { status: stored?.run.status, stale: stored?.run.staleGates ?? [] };
    },
    decisions(id: string, confidence?: string) {
      const stored = deps.store.read(id);
      const records =
        stored?.run.humanReviews.map((decisionId) => ({ decisionId, confidence: "medium" as const })) ?? [];
      if (!confidence) return records;
      return records.filter((record) => record.confidence === confidence);
    },
    evidence(id: string, hash: string) {
      const stored = deps.store.read(id);
      if (!stored) return [];
      return stored.run.gatesPassed.filter((gate) => gate === hash);
    },
    sprint() {
      const state = snapshot();
      return {
        sprintId: state.sprintId,
        goal: state.goal,
        ceremonies: state.ceremonies.map((item) => item.ceremonyId),
        skillPin: state.activePin,
        activePin: state.activePin,
        nextPin: state.nextPin,
        records: state.ceremonies,
        pending: state.pending,
        mission: state.mission ?? "",
        backlog: state.backlog,
        budget: state.budget,
        roleBudgets: state.roleBudgets,
        wakeRole: state.wakeRole,
        wakeMinutes: state.wakeMinutes,
        wakeWindow: state.wakeWindow,
        lastWake: state.lastWake,
      };
    },
    queueRequirement(input: { text: string }) {
      const text = input.text.trim();
      if (!text) return { ok: false as const, error: "validation", effects: [] as Effect[] };
      const item: QueuedRequirement = { id: `Q-${sprintState.backlog.length + 1}`, text };
      const next = { ...snapshot(), backlog: [...sprintState.backlog, item] };
      const saved = remember(next);
      if (!saved.ok) return { ok: false as const, error: saved.error, effects: [] as Effect[] };
      return { ok: true as const, effects: [] as Effect[], sprint: saved.sprint };
    },
    setBudget(input: { currency: string; maxKnownCost: number; allowProductionDeployment?: boolean; roleId?: string }) {
      if (input.allowProductionDeployment !== undefined) {
        return { ok: false as const, error: "unauthorized", effects: [] as Effect[] };
      }
      const currency = input.currency.trim();
      if (!currency || !Number.isFinite(input.maxKnownCost) || input.maxKnownCost < 0) {
        return { ok: false as const, error: "validation", effects: [] as Effect[] };
      }
      if (input.roleId && !deps.roles?.includes(input.roleId)) {
        return { ok: false as const, error: "validation", effects: [] as Effect[] };
      }
      const budget: ProjectBudget = {
        currency,
        maxKnownCost: input.maxKnownCost,
        unknownCostPolicy: "pause-before-new-task",
      };
      const next = input.roleId
        ? {
            ...snapshot(),
            roleBudgets: upsertRoleBudget(sprintState.roleBudgets, { ...budget, roleId: input.roleId }),
          }
        : { ...snapshot(), budget };
      const saved = remember(next);
      if (!saved.ok) return { ok: false as const, error: saved.error, effects: [] as Effect[] };
      return { ok: true as const, effects: [] as Effect[], sprint: saved.sprint };
    },
    setWake(input: { intervalMinutes: number; roleId?: string }) {
      if (!Number.isInteger(input.intervalMinutes) || input.intervalMinutes < 1) {
        return { ok: false as const, error: "validation", effects: [] as Effect[] };
      }
      if (input.roleId && !deps.roles?.includes(input.roleId)) {
        return { ok: false as const, error: "validation", effects: [] as Effect[] };
      }
      const saved = remember({
        ...snapshot(),
        wakeMinutes: input.intervalMinutes,
        wakeRole: input.roleId,
      });
      if (!saved.ok) return { ok: false as const, error: saved.error, effects: [] as Effect[] };
      return { ok: true as const, effects: [] as Effect[], sprint: saved.sprint };
    },
    setMission(input: { text: string }) {
      const mission = input.text.trim();
      if (!mission) return { ok: false as const, error: "validation", effects: [] as Effect[] };
      const saved = remember({ ...snapshot(), mission });
      if (!saved.ok) return { ok: false as const, error: saved.error, effects: [] as Effect[] };
      return { ok: true as const, effects: [] as Effect[], sprint: saved.sprint };
    },
    assignRequirement(input: { id: string; roleId: string }) {
      if (!sprintState.backlog.some((item) => item.id === input.id)) {
        return { ok: false as const, error: "validation", effects: [] as Effect[] };
      }
      if (!deps.roles?.includes(input.roleId)) {
        return { ok: false as const, error: "validation", effects: [] as Effect[] };
      }
      const saved = remember({
        ...snapshot(),
        backlog: sprintState.backlog.map((item) => (item.id === input.id ? { ...item, roleId: input.roleId } : item)),
      });
      if (!saved.ok) return { ok: false as const, error: saved.error, effects: [] as Effect[] };
      return { ok: true as const, effects: [] as Effect[], sprint: saved.sprint };
    },
    thread(id: string) {
      const stored = deps.store.read(id);
      if (!stored) return undefined;
      return {
        id: stored.id,
        requirement: stored.requirement,
        status: stored.run.status,
        decisionIds: stored.run.humanReviews,
        evidence: stored.run.gatesPassed,
        answers: stored.answerNotes ?? [],
      };
    },
    wakeTick(now: number): WakeTickResult {
      if (!sprintState.wakeMinutes) return { ok: true, result: "off" };
      const current = latestRun();
      if (current) {
        const kind = classifyRun(current.run.status);
        if (kind === "waiting") return finishWake({ window: 0, queueId: current.id, result: "waiting" });
        if (kind === "active") return finishWake({ window: 0, queueId: current.id, result: "active" });
      }
      const nextItem = sprintState.backlog.find(
        (item) => !item.startedRunId && (!sprintState.wakeRole || item.roleId === sprintState.wakeRole),
      );
      if (!nextItem) return finishWake({ window: 0, queueId: "", result: "idle" });
      const window = Math.floor(now / (sprintState.wakeMinutes * 60_000));
      if (sprintState.wakeWindow === window) {
        return finishWake({ window, queueId: nextItem.id, result: "same-window" });
      }
      const created = startRun(nextItem.text);
      const started = created.run;
      if (!created.ok || !started) return { ok: false, error: created.error, result: "idle" };
      if (deps.dryRun) return { ok: true, result: "started", runId: started.id };
      const backlog = sprintState.backlog.map((item) =>
        item.id === nextItem.id ? { ...item, startedRunId: started.id } : item,
      );
      const saved = remember({
        ...snapshot(),
        backlog,
        wakeWindow: window,
        lastWake: { window, queueId: nextItem.id, result: "started" },
      });
      if (!saved.ok) return { ok: false, error: saved.error, result: "started", runId: started.id };
      return { ok: true, result: "started", runId: started.id };
    },
    skillsPending() {
      return sprintState.pending.map((item) => ({ id: item.id, blockedBy: item.reason }));
    },
  };
}
