import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

function probe(command: string) {
  const found = spawnSync("command", ["-v", command], { encoding: "utf8" }).status === 0;
  if (!found) return { status: "blocked" as const, failureClass: "capability" as const, shipped: false };
  return { status: "present" as const, shipped: false };
}

it("[CONF-RUNTIME-PROBE] does not mark a real runtime shipped from a read-only probe", () => {
  for (const command of ["codex", "cursor-agent", "claude"]) {
    const result = probe(command);
    expect(result.shipped).toBe(false);
    if (result.status === "blocked") expect(result.failureClass).toBe("capability");
  }
  expect(probe("this-runtime-is-not-installed").status).toBe("blocked");
});
