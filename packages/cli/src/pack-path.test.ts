import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { skillFile, workflowFile } from "./pack-path.ts";

const directories: string[] = [];

function tree(prefix: string): string {
  const directory = mkdtempSync(path.join(tmpdir(), prefix));
  directories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe("pack paths", () => {
  it("uses the workflow and skill beside the package when the monorepo path is absent", () => {
    const root = tree("karigar-pack-bundled-");
    const base = path.join(root, "node_modules", "@rut2prajapati", "karigar");
    const workflow = path.join(base, "workflows", "feature.json");
    const skill = path.join(base, "skills", "software-engineer.md");
    mkdirSync(path.dirname(workflow), { recursive: true });
    mkdirSync(path.dirname(skill), { recursive: true });
    writeFileSync(workflow, '{"id":"feature"}\n');
    writeFileSync(skill, "bundled skill\n");

    expect(workflowFile(base)).toBe(workflow);
    expect(skillFile(base, "software-engineer")).toBe(skill);
  });

  it("uses the monorepo workflow and skill when the package copies are absent", () => {
    const root = tree("karigar-pack-source-");
    const base = path.join(root, "packages", "cli", "src");
    const workflow = path.join(root, "packages", "workflows", "feature.json");
    const skill = path.join(
      root,
      "packages",
      "team-default",
      "skills",
      "software-engineer.md",
    );
    mkdirSync(base, { recursive: true });
    mkdirSync(path.dirname(workflow), { recursive: true });
    mkdirSync(path.dirname(skill), { recursive: true });
    writeFileSync(workflow, "{}\n");
    writeFileSync(skill, "source skill\n");

    expect(workflowFile(base)).toBe(workflow);
    expect(skillFile(base, "software-engineer")).toBe(skill);
  });
});
