import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const failureClasses = ["installation", "auth", "capability", "permission", "connectivity"];

it("[E2E-AT-01] [AT-01] inits and runs doctor with no real credentials and a clean fixture status", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-e2e-"));
  try {
    execFileSync("git", ["init"], { cwd: directory });
    const cli = path.join(root, "packages/cli/src/main.ts");
    execFileSync(process.execPath, [cli, "init", "--dir", directory], { cwd: root });
    const doctor = execFileSync(process.execPath, [cli, "doctor", "--json", "--provider", "all"], {
      cwd: directory,
      encoding: "utf8",
    });
    const report = JSON.parse(doctor) as {
      diagnoses: Array<{ id: string; ok: boolean; failureClass?: string; message: string }>;
    };
    expect(report.diagnoses.find((row) => row.id === "mock")?.ok).toBe(true);
    for (const row of report.diagnoses) {
      if (!row.ok) expect(failureClasses).toContain(row.failureClass);
      expect(row.message).not.toMatch(/sk-[A-Za-z0-9]+|ghp_[A-Za-z0-9]+|xoxb-[A-Za-z0-9-]+/);
    }
    const mock = execFileSync(process.execPath, [cli, "mock-run"], { cwd: directory, encoding: "utf8" });
    expect(JSON.parse(mock).provider).toBe("mock");
    const status = execFileSync("git", ["status", "--porcelain"], { cwd: directory, encoding: "utf8" });
    expect(status.trim().split("\n").filter(Boolean)).toEqual(["?? .karigar/"]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
