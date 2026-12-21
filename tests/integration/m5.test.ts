import { spawnSync } from "node:child_process";
import path from "node:path";
import { createObjectStore } from "@karigar/artifact-s3";
import { createMockRuntime } from "@karigar/runtime-mock";
import { createPluginRuntime } from "@karigar/runtime-plugin";
import { createPostgresStore } from "@karigar/storage-postgres";
import { expect, it } from "vitest";

function memoryQuery() {
  const runs = new Map<string, string>();
  const leases = new Map<string, { generation: number; holder: string }>();
  const outbox: string[] = [];
  const query = (sql: string, params: unknown[] = []) => {
    if (sql.startsWith("CREATE")) return [];
    if (sql.startsWith("INSERT INTO runs")) {
      runs.set(String(params[0]), String(params[1]));
      return [];
    }
    if (sql.startsWith("SELECT body FROM runs")) {
      const body = runs.get(String(params[0]));
      return body ? [{ body }] : [];
    }
    if (sql.startsWith("INSERT INTO outbox")) {
      outbox.push(String(params[1]));
      return [];
    }
    if (sql.startsWith("SELECT generation")) {
      const lease = leases.get(String(params[0]));
      return lease ? [lease] : [];
    }
    if (sql.startsWith("INSERT INTO leases")) {
      leases.set(String(params[0]), { generation: Number(params[1]), holder: String(params[2]) });
      return [];
    }
    throw new Error(sql);
  };
  return { query, outbox };
}

it("[INT-PG-SHARE] round-trips state and objects through the same port shapes", () => {
  const db = memoryQuery();
  const store = createPostgresStore(db.query);
  expect(store.commit({ id: "run-1" }, [{ type: "RunCreated" }]).ok).toBe(true);
  expect(store.read("run-1")?.id).toBe("run-1");
  expect(db.outbox).toHaveLength(1);
  expect(store.lease("task-1", "worker-a").ok).toBe(true);
  expect(store.lease("task-1", "worker-b").ok).toBe(false);
  const objects = new Map<string, Uint8Array>();
  const artifacts = createObjectStore({
    put(key, bytes) {
      objects.set(key, bytes);
    },
    get(key) {
      return objects.get(key);
    },
  });
  const bytes = new TextEncoder().encode("artifact");
  const saved = artifacts.put(bytes);
  expect(artifacts.get(saved.hash)).toEqual(bytes);
});

it("[E2E-M5-PLUGIN] [NFR-02-SCALE] runs a fourth runtime and 100 synthetic tasks", () => {
  const plugin = createPluginRuntime();
  expect(plugin.probe().provider).toBe("plugin");
  expect(plugin.execute({ id: "task-1" }).outcome).toBe("succeeded");
  const runtime = createMockRuntime();
  for (let index = 0; index < 100; index += 1) runtime.execute({ id: `task-${index}` });
  expect(new Set(runtime.calls).size).toBe(100);
});

it("runs the worker entry as its own process", () => {
  const entry = path.resolve(import.meta.dirname, "../../packages/worker/src/process.ts");
  const result = spawnSync(process.execPath, [entry, "/work", "src/app.ts"], { encoding: "utf8" });
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout).ok).toBe(true);
  const denied = spawnSync(process.execPath, [entry, "/work", "../secret"], { encoding: "utf8" });
  expect(JSON.parse(denied.stdout).ok).toBe(false);
});
