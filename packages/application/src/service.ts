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

export type StoredRun = {
  id: string;
  projectId: string;
  run: Run;
  requirement: string;
  workflowHash: string;
  skillPin: string;
  authorAttemptId?: string;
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

export type SprintState = {
  sprintId: string;
  goal: string;
  ceremonies: CeremonyNote[];
  activePin: string;
  nextPin: string;
  pending: SprintProposal[];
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
  };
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
    };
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
    answer(id: string, decisionId: string) {
      return pipeline(id, { name: "answer", decisionId }, "answer");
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
      },
    ): CommandResult {
      if (!deps.store.read(id)) return { ok: false, error: "validation", effects: [] };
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
        backlog: [] as string[],
        ceremonies: state.ceremonies.map((item) => item.ceremonyId),
        skillPin: state.activePin,
        activePin: state.activePin,
        nextPin: state.nextPin,
        records: state.ceremonies,
        pending: state.pending,
      };
    },
    skillsPending() {
      return sprintState.pending.map((item) => ({ id: item.id, blockedBy: item.reason }));
    },
  };
}
