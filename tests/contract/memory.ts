import type { Effect, Run } from "@karigar/core";
import { initialRun } from "@karigar/core";
import type { RuntimePort, StateStore, StoredRun } from "@karigar/application";

export function createMemoryStore(): StateStore & { failNext(): void; outbox: Effect[] } {
  const rows = new Map<string, StoredRun>();
  const outbox: Effect[] = [];
  let version = 0;
  let fail = false;
  return {
    failNext() {
      fail = true;
    },
    version() {
      return version;
    },
    commit(record, effects) {
      if (fail) {
        fail = false;
        return { ok: false, error: "unknown" };
      }
      version += 1;
      rows.set(record.id, structuredClone(record));
      outbox.push(...effects);
      return { ok: true };
    },
    read(id) {
      const row = rows.get(id);
      return row ? structuredClone(row) : undefined;
    },
    outbox,
  };
}

export function createRuntime(): RuntimePort & { reconciled: string[] } {
  const calls: string[] = [];
  const reconciled: string[] = [];
  return {
    calls,
    reconciled,
    execute(key) {
      calls.push(key);
    },
    reconcile(key) {
      reconciled.push(key);
      return { outcome: "unknown" };
    },
  };
}

export function createIntegration() {
  const calls: string[] = [];
  return {
    calls,
    upsert(key: string) {
      calls.push(key);
    },
  };
}

export function seedRun(store: StateStore, patch: Partial<Run> = {}, extra: Partial<StoredRun> = {}): StoredRun {
  const stored: StoredRun = {
    id: "run-1",
    projectId: "app",
    run: initialRun({ status: "waiting_approval", ...patch }),
    requirement: "ship the preview",
    workflowHash: "wf-1",
    skillPin: "pin-1",
    ...extra,
  };
  store.commit(stored, []);
  return stored;
}
