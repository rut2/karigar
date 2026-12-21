export const packageName = "@karigar/runtime-plugin";

export function createPluginRuntime() {
  return {
    probe() {
      return { ok: true as const, provider: "plugin" as const };
    },
    execute(task: { id: string }) {
      return { outcome: "succeeded" as const, taskId: task.id };
    },
  };
}
