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

  it("keeps nightly and opt-in off push", () => {
    expect(triggerKeys("nightly.yml")).not.toContain("push");
    expect(triggerKeys("opt-in.yml")).not.toContain("push");
    expect(triggerKeys("nightly.yml")).toContain("schedule");
    expect(triggerKeys("nightly.yml")).toContain("workflow_dispatch");
    expect(triggerKeys("opt-in.yml")).toEqual(["workflow_dispatch"]);
  });
});
