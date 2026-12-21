import { acceptWebhook, doneStatusPassesGate } from "@karigar/integration-clickup";
import { mergeAllowed } from "@karigar/integration-github";
import { mergeRequestAllowed } from "@karigar/integration-gitlab";
import { expect, it } from "vitest";

it("[INT-CLICKUP-ONCE] [INT-CLICKUP-DONE] [INT-CLICKUP-SIGNATURE] creates one run and ignores a Done status", () => {
  const seen = new Map<string, string>();
  expect(acceptWebhook(seen, { id: "evt-1", signatureOk: false }).accepted).toBe(false);
  const first = acceptWebhook(seen, { id: "evt-1", signatureOk: true });
  const second = acceptWebhook(seen, { id: "evt-1", signatureOk: true });
  expect(first.accepted && !first.duplicate && second.accepted && second.duplicate && first.runId === second.runId).toBe(
    true,
  );
  expect(doneStatusPassesGate("fail")).toBe(false);
  expect(doneStatusPassesGate("pass")).toBe(true);
});

it("[INT-SCM-PROTECT] [INT-SCM-GITLAB-URL] blocks a failing check and a foreign GitLab host", () => {
  expect(mergeAllowed({ protectedBranch: true, ci: "fail", sha: "a" })).toBe(false);
  expect(mergeAllowed({ protectedBranch: true, ci: "pass", sha: "b", greenSha: "a" })).toBe(false);
  expect(mergeAllowed({ protectedBranch: true, ci: "pass", sha: "a", greenSha: "a" })).toBe(true);
  expect(mergeAllowed({ protectedBranch: false, ci: "fail", sha: "a" })).toBe(false);
  expect(
    mergeRequestAllowed({ baseUrl: "https://evil.example", configuredBase: "https://gitlab.com", pipeline: "pass" }).ok,
  ).toBe(false);
  expect(mergeRequestAllowed({ baseUrl: "https://gitlab.com", configuredBase: "https://gitlab.com", pipeline: "pass" }).ok).toBe(
    true,
  );
});
