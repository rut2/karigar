import { expect, it } from "vitest";

it("runs only a synthetic attendance fixture", () => {
  const fixture = {
    name: "FX-ATTENDANCE-SYNTH",
    people: [
      { id: "person-1", name: "Synthetic Ada", hours: 8 },
      { id: "person-2", name: "Synthetic Bao", hours: 7 },
    ],
  };
  expect(fixture.people.every((person) => person.name.startsWith("Synthetic"))).toBe(true);
  expect(JSON.stringify(fixture)).not.toMatch(/ssn|payroll export|employee id/i);
  const total = fixture.people.reduce((sum, person) => sum + person.hours, 0);
  expect(total).toBe(15);
});
