import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const names = [
  "FX-R1-FAILING-TEST",
  "FX-LYING-SUMMARY",
  "FX-MEDIUM-CONFIDENCE",
  "FX-MISSING-CONFIDENCE",
  "FX-LOW-CONFIDENCE",
  "FX-SECRET-SHAPED",
  "FX-CYCLE-WORKFLOW",
  "FX-UNKNOWN-ROLE",
  "FX-WEAKEN-GATE",
];

it("loads the M0 and M1 fixtures", () => {
  for (const name of names) {
    const directory = path.join(root, "tests/fixtures", name);
    const files = readdirSync(directory).filter((file) => file !== ".gitkeep");
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const body = readFileSync(path.join(directory, file), "utf8");
      expect(body.trim().length).toBeGreaterThan(0);
      if (file.endsWith(".json")) expect(() => JSON.parse(body)).not.toThrow();
    }
  }
});

it("keeps the UAT template unsigned", () => {
  const template = readFileSync(path.join(root, "tests/uat/evidence/TEMPLATE.md"), "utf8");
  expect(template).toContain("| Result | |");
  expect(template).not.toContain("| Result | accepted |");
  expect(template).not.toContain("| Result | rejected |");
});
