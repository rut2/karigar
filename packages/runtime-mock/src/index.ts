export const packageName = "@karigar/runtime-mock";

export type MockTask = {
  id: string;
  confidence?: "high" | "medium" | "low";
  summary?: string;
  crash?: boolean;
  ambiguous?: boolean;
};

export function createMockRuntime() {
  const calls: string[] = [];
  return {
    calls,
    probe() {
      return { ok: true as const, provider: "mock" as const };
    },
    execute(task: MockTask) {
      calls.push(task.id);
      if (task.crash) return { outcome: "process_crash" as const, taskId: task.id };
      if (task.ambiguous) return { outcome: "unknown" as const, taskId: task.id };
      return {
        outcome: "succeeded" as const,
        taskId: task.id,
        confidence: task.confidence ?? "high",
        summary: task.summary ?? "pass",
      };
    },
  };
}
