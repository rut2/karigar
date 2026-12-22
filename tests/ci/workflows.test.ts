import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");

function triggerKeys(fileName: string): string[] {
  const source = readFileSync(path.join(root, ".github", "workflows", fileName), "utf8");
  const lines = source.split("\n");
  const start = lines.findIndex((line) => line === "on:" || line.startsWith("on:"));
  expect(start).toBeGreaterThanOrEqual(0);
  const keys: string[] = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (line.length > 0 && !line.startsWith(" ") && !line.startsWith("#")) break;
    const match = line.match(/^  ([A-Za-z0-9_-]+):/);
    if (match?.[1]) keys.push(match[1]);
  }
  return keys;
}

describe("CI lanes", () => {
  it("runs pr-fast and pr-integration on push", () => {
    expect(triggerKeys("pr-fast.yml")).toContain("push");
    expect(triggerKeys("pr-integration.yml")).toContain("push");
  });

  it("publishes the CLI only from a version tag", () => {
    const source = readFileSync(path.join(root, ".github", "workflows", "release.yml"), "utf8");
    const build = readFileSync(path.join(root, "packages", "cli", "build.mjs"), "utf8");
    expect(triggerKeys("release.yml")).toEqual(["push"]);
    expect(source).not.toContain("pull_request");
    expect(source).not.toContain("schedule");
    expect(source).toContain('tags:');
    expect(source).toContain('"v*.*.*"');
    expect(source).toContain("tag must be vMAJOR.MINOR.PATCH");
    expect(source).toContain("npm publish --access public --provenance");
    expect(source).not.toContain("NPM_TOKEN");
    expect(source).toContain("working-directory: packages/cli/dist");
    expect(build).toContain('process.env.KARIGAR_VERSION ?? "0.0.0"');
    expect(build).toContain('README.md');
    expect(build).toContain("git+https://github.com/rut2/karigar.git");
    expect(build).not.toMatch(/version:\s*"\d/);
  });

  it("keeps nightly and opt-in off push", () => {
    expect(triggerKeys("nightly.yml")).not.toContain("push");
    expect(triggerKeys("opt-in.yml")).not.toContain("push");
    expect(triggerKeys("nightly.yml")).toContain("schedule");
    expect(triggerKeys("nightly.yml")).toContain("workflow_dispatch");
    expect(triggerKeys("opt-in.yml")).toEqual(["workflow_dispatch"]);
  });
});
