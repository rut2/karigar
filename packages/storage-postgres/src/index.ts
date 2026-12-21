export const packageName = "@karigar/storage-postgres";

export type Query = (sql: string, params?: unknown[]) => unknown[];

export function createPostgresStore(query: Query) {
  query("CREATE TABLE IF NOT EXISTS runs (id text primary key, body text)");
  query("CREATE TABLE IF NOT EXISTS outbox (run_id text, body text)");
  query("CREATE TABLE IF NOT EXISTS leases (task_id text primary key, generation int, holder text)");
  return {
    commit(record: { id: string }, effects: unknown[]) {
      query(
        "INSERT INTO runs (id, body) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET body = EXCLUDED.body",
        [record.id, JSON.stringify(record)],
      );
      for (const effect of effects) {
        query("INSERT INTO outbox (run_id, body) VALUES ($1, $2)", [record.id, JSON.stringify(effect)]);
      }
      return { ok: true as const };
    },
    read(id: string) {
      const rows = query("SELECT body FROM runs WHERE id = $1", [id]) as Array<{ body: string }>;
      const row = rows[0];
      return row ? (JSON.parse(row.body) as { id: string }) : undefined;
    },
    lease(taskId: string, holder: string) {
      const rows = query("SELECT generation, holder FROM leases WHERE task_id = $1", [taskId]) as Array<{
        generation: number;
        holder: string;
      }>;
      const current = rows[0];
      if (current && current.holder !== holder) return { ok: false as const, error: "lease_fenced" as const };
      const generation = current ? current.generation + 1 : 1;
      query(
        "INSERT INTO leases (task_id, generation, holder) VALUES ($1, $2, $3) ON CONFLICT (task_id) DO UPDATE SET generation = EXCLUDED.generation, holder = EXCLUDED.holder",
        [taskId, generation, holder],
      );
      return { ok: true as const, generation };
    },
  };
}
