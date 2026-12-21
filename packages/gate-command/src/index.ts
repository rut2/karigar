import { spawnSync } from "node:child_process";

export const packageName = "@karigar/gate-command";

export function judgeGate(_summary: string, exitCode: number): "pass" | "fail" {
  return exitCode === 0 ? "pass" : "fail";
}

export function runGate(command: readonly string[]) {
  const [binary, ...args] = command;
  if (!binary) return { status: "blocked" as const, reason: "missing binary", command };
  const result = spawnSync(binary, args, { encoding: "utf8" });
  if (result.error) return { status: "blocked" as const, reason: "missing binary", command };
  const exitCode = result.status ?? 1;
  return {
    status: exitCode === 0 ? ("pass" as const) : ("fail" as const),
    exitCode,
    stdout: result.stdout,
    stderr: result.stderr,
    command,
  };
}
