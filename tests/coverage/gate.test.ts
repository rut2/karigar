import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

it("requires 100 percent line and branch coverage on the deterministic packages", () => {
  const source = readFileSync(path.resolve(import.meta.dirname, "../../vitest.config.ts"), "utf8");
  expect(source).toContain("lines: 100");
  expect(source).toContain("branches: 100");
  expect(source).toContain("packages/contracts/src/**/*.ts");
  expect(source).toContain("packages/core/src/**/*.ts");
  expect(source).toContain("packages/application/src/**/*.ts");
});
