import { createHash } from "node:crypto";

export const packageName = "@karigar/integration-local";

export type LocalPullRequest = { id: string; merged: false; key: string };

export function createLocalBroker() {
  const pullRequests = new Map<string, LocalPullRequest>();
  return {
    intake(markdown: string) {
      return { hash: createHash("sha256").update(markdown).digest("hex"), text: markdown };
    },
    openPullRequest(key: string): LocalPullRequest {
      const existing = pullRequests.get(key);
      if (existing) return existing;
      const created = { id: `pr-${pullRequests.size + 1}`, merged: false as const, key };
      pullRequests.set(key, created);
      return created;
    },
    list(): LocalPullRequest[] {
      return [...pullRequests.values()];
    },
  };
}
