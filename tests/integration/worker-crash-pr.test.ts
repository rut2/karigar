import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createLocalBroker } from "@karigar/integration-local";
import { resumeLocalPullRequest } from "@karigar/worker";
import { expect, it } from "vitest";

it("[INT-WORKER-CRASH-PR] reconciles one pull request when status was not saved", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-crash-pr-"));
  const first = createLocalBroker(directory).openPullRequest("m1-goal", {
    requirementIds: ["R1"],
    candidateSha: "abc123",
  });
  const resumed = resumeLocalPullRequest(
    createLocalBroker(directory),
    "m1-goal",
    {
      requirementIds: ["R1"],
      candidateSha: "abc123",
    },
  );
  expect(resumed.pullRequest.id).toBe(first.id);
  expect(resumed.pullRequest.merged).toBe(false);
  expect(resumed.pullRequestCount).toBe(1);
  expect(
    createLocalBroker(directory)
      .list()
      .map((record) => record.id),
  ).toEqual([first.id]);
  rmSync(directory, { recursive: true, force: true });
});
