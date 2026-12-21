import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { doctorJson, doctorReport, failureClasses } from "./doctor.ts";
import { initProject } from "./init.ts";
import { defaultProbes, run } from "./main.ts";
import { redact } from "./redact.ts";

const classes = ["installation", "auth", "capability", "permission", "connectivity"] as const;

describe("doctor", () => {
  it("[HOST-CLI-DOCTOR] reports providers without writing and keeps the mock path", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "karigar-doctor-"));
    const before = readdirSync(directory);
    const report = doctorReport([
      { id: "node", ok: true, required: true, failureClass: "installation", message: "node ok" },
      { id: "mock", ok: true, required: true, failureClass: "capability", message: "mock runtime is available" },
      {
        id: "codex",
        ok: false,
        required: false,
        failureClass: "capability",
        message: "codex cli is not installed token sk-supersecretvalue",
      },
    ]);
    expect(readdirSync(directory)).toEqual(before);
    rmSync(directory, { recursive: true });
    expect(report.ok).toBe(true);
    expect(report.diagnoses.find((row) => row.id === "mock")?.ok).toBe(true);
    expect(report.diagnoses.find((row) => row.id === "codex")?.ok).toBe(false);
    const json = doctorJson(
      [
        { id: "mock", ok: true, required: true, failureClass: "capability", message: "mock runtime is available" },
        {
          id: "codex",
          ok: false,
          required: false,
          failureClass: "capability",
          message: "missing sk-supersecretvalue",
        },
      ],
      ["sk-supersecretvalue"],
    );
    expect(json).not.toContain("sk-supersecretvalue");
    expect(json).toContain("[redacted]");
  });

  it("[HOST-CLI-DOCTOR-001] uses only the closed failureClass set", () => {
    const report = doctorReport([
      { id: "codex", ok: false, required: false, failureClass: "capability", message: "missing provider" },
      { id: "clickup", ok: false, required: false, failureClass: "auth", message: "missing token" },
      { id: "git", ok: false, required: true, failureClass: "installation", message: "git missing" },
      { id: "disk", ok: false, required: false, failureClass: "permission", message: "not writable" },
      { id: "api", ok: false, required: false, failureClass: "connectivity", message: "unreachable" },
    ]);
    expect(report.ok).toBe(false);
    expect(failureClasses).toEqual(classes);
    for (const diagnosis of report.diagnoses) {
      expect(classes).toContain(diagnosis.failureClass);
    }
    expect(classes).toContain(report.failureClass);
  });

  it("[HOST-CLI-DOCTOR-001] names an installed command and a missing cursor-agent", () => {
    const probes = defaultProbes((command) => command === "node" || command === "git" || command === "agent" || command === "codex");
    expect(probes.find((row) => row.id === "codex")).toMatchObject({ ok: true, message: "codex cli is installed" });
    expect(probes.find((row) => row.id === "cursor")).toMatchObject({
      ok: false,
      failureClass: "capability",
      message: "cursor agent cli is not installed",
    });
    expect(probes.find((row) => row.id === "claude-code")?.ok).toBe(false);
    expect(probes.find((row) => row.id === "mock")?.message).toBe("mock runtime is available");
  });

  it("redacts short ignored values and pattern-shaped secrets", () => {
    expect(redact("ghp_abcdefghijklmnopqrstuvwxyz", [])).toContain("[redacted]");
    expect(redact("keep short", ["short"])).toBe("keep short");
    expect(redact("visible", [])).toBe("visible");
  });

  it("runs init once and leaves an existing pack in place", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "karigar-init-"));
    const first = run(["init", "--dir", directory]);
    const second = run(["init", "--dir", directory]);
    expect(first.exitCode).toBe(0);
    expect(JSON.parse(second.stdout)).toEqual({ wrote: [] });
    expect(initProject(directory).wrote).toEqual([]);
    expect(run(["mock-run"]).exitCode).toBe(0);
    const demoDir = mkdtempSync(path.join(tmpdir(), "karigar-demo-"));
    const demo = JSON.parse(run(["run"], demoDir).stdout) as {
      state: string;
      decisionId: string;
      gate: string;
      merged: boolean;
      pullRequestCount: number;
    };
    expect(demo).toMatchObject({
      state: "waiting_human",
      decisionId: "DEC-medium",
      gate: "fail",
      merged: false,
      pullRequestCount: 1,
    });
    expect(JSON.parse(run(["status"], demoDir).stdout).decisionId).toBe("DEC-medium");
    expect(run(["status"], directory).exitCode).toBe(1);
    rmSync(demoDir, { recursive: true });
    expect(run(["nope"]).exitCode).toBe(1);
    expect(run(["init", "--dir"]).exitCode).toBe(1);
    rmSync(directory, { recursive: true });
  });
});
