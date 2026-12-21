import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

it("runs only a synthetic attendance fixture", () => {
  const file = path.resolve(import.meta.dirname, "../fixtures/FX-ATTENDANCE-SYNTH/policy.json");
  const fixture = JSON.parse(readFileSync(file, "utf8")) as {
    name: string;
    people: Array<{ name: string; hours: number }>;
    payrollHours: Record<string, number>;
  };
  expect(fixture.name).toBe("FX-ATTENDANCE-SYNTH");
  expect(fixture.people.every((person) => person.name.startsWith("Synthetic"))).toBe(true);
  expect(JSON.stringify(fixture)).not.toMatch(/ssn|payroll export|employee id/i);
  const total = fixture.people.reduce((sum, person) => sum + person.hours, 0);
  expect(total).toBe(15);
  expect(Object.values(fixture.payrollHours).reduce((sum, hours) => sum + hours, 0)).toBe(15);
});
