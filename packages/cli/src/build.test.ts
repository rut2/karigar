import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("published package", () => {
  it("ships the feature workflow and role skills beside main.js", () => {
    execFileSync(process.execPath, ["build.mjs"], { cwd: cli, stdio: "pipe" });
    const dist = path.join(cli, "dist");
    const manifest = JSON.parse(
      readFileSync(path.join(dist, "package.json"), "utf8"),
    ) as {
      files: string[];
    };
    expect(existsSync(path.join(dist, "workflows", "feature.json"))).toBe(true);
    expect(existsSync(path.join(dist, "skills", "software-engineer.md"))).toBe(
      true,
    );
    expect(manifest.files).toEqual(
      expect.arrayContaining(["workflows", "skills"]),
    );
  }, 60_000);
});
