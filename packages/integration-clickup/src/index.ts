export const packageName = "@karigar/integration-clickup";

export function acceptWebhook(
  seen: Map<string, string>,
  input: { id: string; signatureOk: boolean },
) {
  if (!input.signatureOk) return { accepted: false as const, error: "unauthorized" as const };
  const existing = seen.get(input.id);
  if (existing) return { accepted: true as const, duplicate: true as const, runId: existing };
  const runId = `run-${seen.size + 1}`;
  seen.set(input.id, runId);
  return { accepted: true as const, duplicate: false as const, runId };
}

export function doneStatusPassesGate(gate: "pass" | "fail"): boolean {
  return gate === "pass";
}
