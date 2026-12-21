import {
  evaluateRetro,
  fold as coreFold,
  initialRun,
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
};

export type RuntimePort = {
  execute(key: string): void;
  reconcile(key: string): { outcome: "succeeded" | "failed" | "unknown" };
  calls: string[];
};

export type IntegrationPort = {
  upsert(key: string): void;
  calls: string[];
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
};

export type CommandResult = { ok: boolean; error?: string; run?: StoredRun; effects: Effect[] };

const ACTOR_COMMANDS = new Set(["approve", "reject", "answer", "pinSkills"]);

export function createApplication(deps: ApplicationDeps) {
  const fold = deps.fold ?? coreFold;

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
        deps.runtime.execute(item.key ?? item.hash ?? item.type);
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
    retry(id: string) {
      const current = deps.store.read(id);
      if (!current) return { ok: false, error: "validation", effects: [] };
      for (const key of current.run.unknownKeys) deps.runtime.reconcile(key);
      if (current.run.unknownKeys.length > 0) {
        return { ok: false, error: "unknown", effects: [] };
      }
      return pipeline(id, { name: "retry" }, "retry");
    },
    ceremony(record: { type: string; empty?: boolean }) {
      const key = record.empty ? "no new evidence" : record.type;
      return { ok: true, effects: [{ type: "CeremonyRecorded", key }] as Effect[] };
    },
    pinSkills(input: Parameters<typeof evaluateRetro>[0]) {
      if (deps.shared && !deps.actor) return { ok: false, error: "missing_actor", effects: [] as Effect[] };
      const result = evaluateRetro(input);
      if (!result.pin) return { ok: false, error: result.error ?? "low_confidence", effects: [] as Effect[] };
      return { ok: true, effects: [{ type: "SkillPinned" }] as Effect[] };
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
      return { goal: "", backlog: [] as string[], ceremonies: [] as string[], skillPin: "" };
    },
    skillsPending() {
      return [] as Array<{ id: string; blockedBy: string }>;
    },
  };
}
