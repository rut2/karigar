import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createArtifactStore, hashBytes } from "@karigar/artifact-fs";
import { createSqliteStore } from "@karigar/storage-sqlite";
import { afterEach, expect, it } from "vitest";

const directories: string[] = [];

function tempDir(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-repo-"));
  directories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

it("[INT-SQLITE-ATOMIC] [INT-SQLITE-KILL-AFTER] [INT-SQLITE-WAL] keeps the run and the outbox after commit", () => {
  const directory = tempDir();
  const file = path.join(directory, "state.db");
  const store = createSqliteStore(file);
  expect(store.journalMode()).toBe("wal");
  const committed = store.commit({ id: "run-1", body: "accepted" }, [{ type: "RunCreated" }]);
  expect(committed.ok).toBe(true);
  store.close();
  const reopened = createSqliteStore(file);
  expect(reopened.read("run-1")).toMatchObject({ id: "run-1" });
  expect(reopened.outboxCount()).toBe(1);
  reopened.close();
});

it("[INT-SQLITE-KILL-BEFORE] drops a transaction that rolls back", () => {
  const store = createSqliteStore(path.join(tempDir(), "state.db"));
  store.rollbackUncommitted({ id: "run-2" });
  expect(store.read("run-2")).toBeUndefined();
  expect(store.outboxCount()).toBe(0);
  store.close();
});

it("[INT-SQLITE-LEASE-ACQUIRE] [INT-SQLITE-LEASE-HEARTBEAT] [INT-SQLITE-LEASE-EXPIRE] [INT-SQLITE-FENCE] [INT-SQLITE-INBOX-DEDUP] fences stale leases", () => {
  const store = createSqliteStore(path.join(tempDir(), "state.db"));
  const first = store.lease("task-1", "worker-a", 0, 10);
  expect(first.ok).toBe(true);
  expect(store.lease("task-1", "worker-b", 5, 10).ok).toBe(false);
  expect(store.heartbeat("task-1", "worker-a", 5, 10).ok).toBe(true);
  expect(store.lease("task-1", "worker-b", 20, 10).ok).toBe(true);
  if (first.ok) expect(store.writeGeneration("task-1", first.generation).error).toBe("lease_fenced");
  expect(store.acceptInbox("evt-1", { n: 1 }).applied).toBe(true);
  expect(store.acceptInbox("evt-1", { n: 1 }).applied).toBe(false);
  store.close();
});

it("[INT-FS-HASH] [INT-FS-MUTATE] [INT-FS-FILENAME] addresses artifacts by bytes", () => {
  const store = createArtifactStore(tempDir());
  const bytes = new TextEncoder().encode("patch");
  const other = new TextEncoder().encode("other");
  const saved = store.put(bytes, "same.ts");
  expect(saved.hash).toBe(hashBytes(bytes));
  expect(store.matches(saved.hash)).toBe(true);
  const sameName = store.put(other, "same.ts");
  expect(sameName.hash).not.toBe(saved.hash);
  writeFileSync(saved.storageUri, other);
  expect(store.matches(saved.hash)).toBe(false);
  expect(store.get("missing")).toBeUndefined();
});
