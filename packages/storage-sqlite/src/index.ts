import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export const packageName = "@karigar/storage-sqlite";

type RunRow = { body: string };
type CountRow = { c: number };
type ModeRow = { journal_mode: string };
type LeaseRow = { generation: number; holder: string; expires_at: number };

export function createSqliteStore(file: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode=WAL");
  db.exec("CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, body TEXT NOT NULL)");
  db.exec(
    "CREATE TABLE IF NOT EXISTS outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, body TEXT NOT NULL)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS leases (task_id TEXT PRIMARY KEY, generation INTEGER NOT NULL, holder TEXT NOT NULL, expires_at INTEGER NOT NULL)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS inbox (event_id TEXT PRIMARY KEY, body TEXT NOT NULL)",
  );

  const sprintId = "sprint";
  const readRun = db.prepare("SELECT body FROM runs WHERE id = ?");
  const countRuns = db.prepare("SELECT count(*) AS c FROM runs WHERE id != ?");
  const writeRun = db.prepare(
    "INSERT INTO runs (id, body) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET body = excluded.body",
  );
  const writeOutbox = db.prepare("INSERT INTO outbox (run_id, body) VALUES (?, ?)");
  const countOutbox = db.prepare("SELECT count(*) AS c FROM outbox");
  const readLease = db.prepare("SELECT generation, holder, expires_at FROM leases WHERE task_id = ?");
  const writeLease = db.prepare(
    "INSERT INTO leases (task_id, generation, holder, expires_at) VALUES (?, ?, ?, ?) ON CONFLICT(task_id) DO UPDATE SET generation = excluded.generation, holder = excluded.holder, expires_at = excluded.expires_at",
  );

  return {
    commit(record: { id: string; [key: string]: unknown }, effects: unknown[]) {
      db.exec("BEGIN");
      try {
        writeRun.run(record.id, JSON.stringify(record));
        for (const effect of effects) writeOutbox.run(record.id, JSON.stringify(effect));
        db.exec("COMMIT");
        return { ok: true as const };
      } catch {
        db.exec("ROLLBACK");
        return { ok: false as const, error: "unknown" as const };
      }
    },
    read(id: string) {
      if (id === sprintId) return undefined;
      const row = readRun.get(id) as RunRow | undefined;
      return row ? (JSON.parse(row.body) as { id: string; [key: string]: unknown }) : undefined;
    },
    version() {
      return Number((countRuns.get(sprintId) as CountRow).c);
    },
    readSprint() {
      const row = readRun.get(sprintId) as RunRow | undefined;
      return row ? (JSON.parse(row.body) as { goal?: string }) : undefined;
    },
    commitSprint(state: unknown) {
      db.exec("BEGIN");
      try {
        writeRun.run(sprintId, JSON.stringify(state));
        db.exec("COMMIT");
        return { ok: true as const };
      } catch {
        db.exec("ROLLBACK");
        return { ok: false as const, error: "unknown" as const };
      }
    },
    outboxCount() {
      return Number((countOutbox.get() as CountRow).c);
    },
    journalMode() {
      return (db.prepare("PRAGMA journal_mode").get() as ModeRow).journal_mode;
    },
    rollbackUncommitted(record: { id: string; [key: string]: unknown }) {
      db.exec("BEGIN");
      writeRun.run(record.id, JSON.stringify(record));
      db.exec("ROLLBACK");
    },
    lease(taskId: string, holder: string, now: number, ttl: number) {
      const current = readLease.get(taskId) as LeaseRow | undefined;
      if (current && current.expires_at > now && current.holder !== holder) {
        return { ok: false as const, error: "lease_fenced" as const };
      }
      const generation = current ? current.generation + 1 : 1;
      writeLease.run(taskId, generation, holder, now + ttl);
      return { ok: true as const, generation };
    },
    heartbeat(taskId: string, holder: string, now: number, ttl: number) {
      const current = readLease.get(taskId) as LeaseRow | undefined;
      if (!current || current.holder !== holder) return { ok: false as const, error: "lease_fenced" as const };
      writeLease.run(taskId, current.generation, holder, now + ttl);
      return { ok: true as const, expiresAt: now + ttl };
    },
    writeGeneration(taskId: string, generation: number) {
      const current = readLease.get(taskId) as LeaseRow | undefined;
      if (!current || current.generation !== generation) return { ok: false as const, error: "lease_fenced" as const };
      return { ok: true as const };
    },
    acceptInbox(eventId: string, body: unknown) {
      const existing = db.prepare("SELECT event_id FROM inbox WHERE event_id = ?").get(eventId);
      if (existing) return { applied: false as const };
      db.prepare("INSERT INTO inbox (event_id, body) VALUES (?, ?)").run(eventId, JSON.stringify(body));
      return { applied: true as const };
    },
    close() {
      db.close();
    },
  };
}
