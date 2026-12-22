import { spawnSync } from "node:child_process";

export const packageName = "@karigar/runtime-cursor";

export type CursorSpawnResult = {
  status: number | null;
  stdout: string;
  stderr: string;
};

export type CursorSpawnHooks = {
  kill: () => void;
};

export type CursorSpawn = (
  command: string,
  args: string[],
  hooks: CursorSpawnHooks,
) => CursorSpawnResult;

export type CursorTask = {
  id: string;
  role: string;
  prompt: string;
  workspace?: string;
  readOnly?: boolean;
};

export type CursorOutcome = {
  outcome: "succeeded" | "failed" | "blocked" | "unknown";
  confidence?: "high" | "medium" | "low";
};

type Attempt = {
  result: CursorSpawnResult;
  kill: () => void;
  settled: boolean;
};

function outcomeOf(result: CursorSpawnResult): "succeeded" | "failed" | "unknown" {
  if (result.status === null) return "unknown";
  return result.status === 0 ? "succeeded" : "failed";
}

function confidenceOf(stdout: string): CursorOutcome["confidence"] {
  const match = stdout.match(/"confidence"\s*:\s*"(high|medium|low)"/);
  if (match?.[1] === "high" || match?.[1] === "medium" || match?.[1] === "low") return match[1];
  return undefined;
}

function defaultWhich(command: string): boolean {
  const result = spawnSync("sh", ["-c", 'command -v "$1"', "sh", command], {
    encoding: "utf8",
  });
  return result.status === 0;
}

function defaultStatus(): { ok: boolean } {
  const result = spawnSync("cursor-agent", ["status"], {
    encoding: "utf8",
    timeout: 15_000,
  });
  return { ok: result.status === 0 };
}

function defaultSpawn(timeoutMs?: number): CursorSpawn {
  return (command, args, hooks) => {
    const result = spawnSync(command, args, {
      encoding: "utf8",
      timeout: timeoutMs,
    });
    if (result.pid) {
      const pid = result.pid;
      hooks.kill = () => {
        try {
          process.kill(pid);
        } catch {
          return undefined;
        }
        return undefined;
      };
    }
    return {
      status: result.status,
      stdout: result.stdout ?? "",
      stderr: result.stderr ?? "",
    };
  };
}

export function createCursorRuntime(options: {
  workspace: string;
  spawn?: CursorSpawn;
  which?: (command: string) => boolean;
  status?: () => { ok: boolean };
  timeoutMs?: number;
}) {
  const spawn = options.spawn ?? defaultSpawn(options.timeoutMs);
  const which = options.which ?? defaultWhich;
  const status = options.status ?? defaultStatus;
  const attempts = new Map<string, Attempt>();

  function argsFor(task: CursorTask): string[] {
    const workspace = task.workspace ?? options.workspace;
    const args = [
      "--print",
      "--output-format",
      "json",
      "--trust",
      "--workspace",
      workspace,
    ];
    if (task.readOnly) args.push("--mode", "plan");
    args.push(task.prompt);
    return args;
  }

  return {
    probe(): { ok: boolean; failureClass?: "capability" | "auth" } {
      if (!which("cursor-agent"))
        return { ok: false, failureClass: "capability" };
      if (!status().ok) return { ok: false, failureClass: "auth" };
      return { ok: true };
    },
    execute(task: CursorTask): CursorOutcome {
      const current = attempts.get(task.id);
      if (current && !current.settled) return { outcome: "unknown" };
      const hooks: CursorSpawnHooks = { kill() {} };
      const result = spawn("cursor-agent", argsFor(task), hooks);
      const settled = result.status !== null;
      attempts.set(task.id, { result, kill: () => hooks.kill(), settled });
      return {
        outcome: outcomeOf(result),
        confidence: confidenceOf(result.stdout),
      };
    },
    cancel(attemptId: string): { outcome: "canceled" | "unknown" } {
      const current = attempts.get(attemptId);
      if (!current) return { outcome: "unknown" };
      current.kill();
      current.settled = true;
      return { outcome: "canceled" };
    },
    reconcile(key: string): { outcome: "succeeded" | "failed" | "unknown" } {
      const current = attempts.get(key);
      if (!current) return { outcome: "unknown" };
      const outcome = outcomeOf(current.result);
      if (outcome === "unknown") return { outcome: "unknown" };
      current.settled = true;
      return { outcome };
    },
  };
}
