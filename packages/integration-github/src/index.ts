export const packageName = "@karigar/integration-github";

export function mergeAllowed(input: { protectedBranch: boolean; ci: "pass" | "fail"; sha: string; greenSha?: string }): boolean {
  if (!input.protectedBranch) return input.ci === "pass";
  if (input.ci !== "pass") return false;
  if (input.greenSha && input.greenSha !== input.sha) return false;
  return true;
}
