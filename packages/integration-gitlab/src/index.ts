export const packageName = "@karigar/integration-gitlab";

export function mergeRequestAllowed(input: {
  baseUrl: string;
  configuredBase: string;
  pipeline: "pass" | "fail";
}): { ok: boolean; error?: "validation" } {
  if (input.baseUrl !== input.configuredBase) return { ok: false, error: "validation" };
  return { ok: input.pipeline === "pass" };
}
