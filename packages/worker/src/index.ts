import path from "node:path";

export const packageName = "@karigar/worker";

export function ownershipPath(root: string, requested: string): { ok: true; path: string } | { ok: false; error: "validation" } {
  const base = path.resolve(root);
  const target = path.resolve(base, requested);
  if (target !== base && !target.startsWith(base + path.sep)) return { ok: false, error: "validation" };
  return { ok: true, path: target };
}

export function runLocalDemo(input: {
  runtime: {
    execute(task: { id: string; confidence?: "high" | "medium"; summary?: string; ambiguous?: boolean }): {
      outcome: string;
      confidence?: string;
    };
  };
  broker: { openPullRequest(key: string): { id: string; merged: false } };
  gate: { summary: string; exitCode: number };
}) {
  input.runtime.execute({ id: "plan", confidence: "high" });
  const implementation = input.runtime.execute({ id: "implement", confidence: "medium" });
  const questions = implementation.confidence === "high" ? [] : ["DEC-medium"];
  const gate = input.gate.exitCode === 0 ? "pass" : "fail";
  const opened = input.broker.openPullRequest("run-1");
  input.runtime.execute({ id: "pull-request", ambiguous: true });
  const resumed = input.broker.openPullRequest("run-1");
  return {
    questions,
    gate,
    pullRequest: opened,
    resumed,
    openCount: opened.id === resumed.id ? 1 : 2,
    merged: opened.merged,
  };
}
