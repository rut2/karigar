import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { compileWorkflow, evaluatePolicy } from "@karigar/core";
import { workflowSchema } from "@karigar/contracts";
import { describe, expect, it } from "vitest";
import { DEFAULT_ROLES, READ_ONLY_ROLES, packageName } from "./index.ts";

const root = path.resolve(import.meta.dirname, "../../..");

describe("default roster", () => {
  it("keeps a skill file for every default role", () => {
    expect(packageName).toBe("@karigar/team-default");
    const skills = readdirSync(
      path.join(root, "packages/team-default/skills"),
    ).sort();
    expect(skills).toEqual(DEFAULT_ROLES.map((role) => `${role}.md`).sort());
    for (const role of READ_ONLY_ROLES) {
      expect(DEFAULT_ROLES).toContain(role);
    }
  });

  it("compiles the feature workflow and still rejects a weak gate, a cycle, and an unknown role", () => {
    const workflow = workflowSchema.parse(
      JSON.parse(
        readFileSync(
          path.join(root, "packages/workflows/feature.json"),
          "utf8",
        ),
      ),
    );
    const compiled = compileWorkflow(workflow, {
      roles: [...DEFAULT_ROLES],
      allowedPermissions: [],
    });
    expect(compiled.ok).toBe(true);
    if (compiled.ok) {
      const used = new Set(
        compiled.stages.flatMap((stage) => (stage.role ? [stage.role] : [])),
      );
      expect([...used].sort()).toEqual([...DEFAULT_ROLES].sort());
    }
    expect(
      compileWorkflow(
        {
          id: "unknown",
          stages: [{ id: "a", role: "not-a-role", kind: "command", gate: "g" }],
        },
        { roles: [...DEFAULT_ROLES], allowedPermissions: [] },
      ).ok,
    ).toBe(false);
    expect(
      compileWorkflow(
        {
          id: "cycle",
          stages: [
            {
              id: "a",
              role: "tech-lead",
              kind: "command",
              gate: "g",
              needs: ["b"],
            },
            {
              id: "b",
              role: "tech-lead",
              kind: "command",
              gate: "g",
              needs: ["a"],
            },
          ],
        },
        { roles: [...DEFAULT_ROLES], allowedPermissions: [] },
      ).ok,
    ).toBe(false);
    expect(evaluatePolicy([{ confidenceRequired: "low" }]).ok).toBe(false);
  });
});
