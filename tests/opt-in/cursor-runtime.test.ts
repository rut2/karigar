import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createCursorRuntime } from "@karigar/runtime-cursor";
import { expect, it } from "vitest";

it("[CONF-RUNTIME-CAPABILITY] probes cursor-agent and runs one read-only task when it is logged in", () => {
  const probeRuntime = createCursorRuntime({ workspace: process.cwd() });
  const probe = probeRuntime.probe();
  if (!probe.ok) {
    expect(
      probe.failureClass === "capability" || probe.failureClass === "auth",
    ).toBe(true);
    return;
  }
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-cursor-"));
  const git = (args: string[]) =>
    spawnSync("git", args, {
      cwd: directory,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "karigar",
        GIT_AUTHOR_EMAIL: "karigar@example.com",
        GIT_COMMITTER_NAME: "karigar",
        GIT_COMMITTER_EMAIL: "karigar@example.com",
      },
    });
  git(["init"]);
  git(["commit", "--allow-empty", "-m", "init"]);
  const runtime = createCursorRuntime({
    workspace: directory,
    timeoutMs: 60_000,
  });
  const result = runtime.execute({
    id: "opt-in-cursor",
    role: "technical-writer",
    workspace: directory,
    readOnly: true,
    prompt: "Reply with the single word ok. Do not edit files.",
  });
  rmSync(directory, { recursive: true, force: true });
  expect(["succeeded", "failed", "unknown"]).toContain(result.outcome);
});
