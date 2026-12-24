import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");

export const INSTALLABLE = [
  "contracts",
  "core",
  "application",
  "team-default",
  "workflows",
  "cli",
  "sdk",
  "storage-sqlite",
  "artifact-fs",
  "runtime-mock",
  "runtime-codex",
  "runtime-cursor",
  "runtime-claude-code",
  "integration-local",
  "integration-clickup",
  "integration-github",
  "integration-gitlab",
  "gate-command",
  "worker",
  "storage-postgres",
  "artifact-s3",
  "runtime-plugin",
  "server",
  "web",
] as const;

export const ADAPTERS = [
  "storage-sqlite",
  "artifact-fs",
  "runtime-mock",
  "runtime-codex",
  "runtime-cursor",
  "runtime-claude-code",
  "integration-local",
  "integration-clickup",
  "integration-github",
  "integration-gitlab",
  "gate-command",
  "worker",
  "storage-postgres",
  "artifact-s3",
  "runtime-plugin",
] as const;

export const HOSTS = ["cli", "sdk", "server", "web"] as const;

const VENDOR_PREFIXES = [
  "@clickup/",
  "@octokit/",
  "@aws-sdk/",
  "better-sqlite3",
  "pg",
  "postgres",
];

const CORE_IO = [
  "node:fs",
  "node:fs/promises",
  "fs",
  "fs/promises",
  "node:net",
  "net",
  "node:http",
  "http",
  "node:https",
  "https",
  "node:child_process",
  "child_process",
  "node:sqlite",
];

export function sourceFiles(folder: string): string[] {
  const dir = path.join(root, "packages", folder, "src");
  if (!existsSync(dir)) return [];
  const found: string[] = [];
  const walk = (current: string) => {
    for (const entry of readdirSync(current)) {
      const full = path.join(current, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith(".ts") && !entry.endsWith(".test.ts")) found.push(full);
    }
  };
  walk(dir);
  return found;
}

export function importSpecifiers(source: string): string[] {
  const specs: string[] = [];
  for (const match of source.matchAll(/from\s+["']([^"']+)["']/g)) specs.push(match[1] ?? "");
  for (const match of source.matchAll(/import\s*\(\s*["']([^"']+)["']\s*\)/g)) specs.push(match[1] ?? "");
  for (const match of source.matchAll(/require\(\s*["']([^"']+)["']\s*\)/g)) specs.push(match[1] ?? "");
  return specs;
}

describe("workspace layout", () => {
  it("lists only installable package folders", () => {
    const packagesDir = path.join(root, "packages");
    const folders = readdirSync(packagesDir).filter((name) =>
      statSync(path.join(packagesDir, name)).isDirectory(),
    );
    expect(folders.sort()).toEqual([...INSTALLABLE].sort());
  });

  it("keeps the local board hosts from importing each other", () => {
    const serverSpecs = sourceFiles("server").flatMap((file) => importSpecifiers(readFileSync(file, "utf8")));
    const webSpecs = sourceFiles("web").flatMap((file) => importSpecifiers(readFileSync(file, "utf8")));
    expect(serverSpecs).not.toContain("@karigar/cli");
    expect(serverSpecs).not.toContain("@karigar/web");
    expect(webSpecs).not.toContain("@karigar/cli");
    expect(webSpecs).not.toContain("@karigar/server");
    expect(existsSync(path.join(root, "packages", "server"))).toBe(true);
    expect(existsSync(path.join(root, "packages", "web"))).toBe(true);
  });

  it("gives every installable package a private name and a one-line export", () => {
    for (const folder of INSTALLABLE) {
      const manifest = JSON.parse(
        readFileSync(path.join(root, "packages", folder, "package.json"), "utf8"),
      ) as { name: string; private: boolean; type: string };
      expect(manifest.name).toBe(`@karigar/${folder}`);
      expect(manifest.private).toBe(true);
      expect(manifest.type).toBe("module");
      const source = readFileSync(path.join(root, "packages", folder, "src", "index.ts"), "utf8");
      expect(source).toContain(`export const packageName = "@karigar/${folder}";`);
    }
  });

  it("gitignores local state and env files", () => {
    const ignore = readFileSync(path.join(root, ".gitignore"), "utf8");
    expect(ignore).toContain(".karigar-local/");
    expect(ignore).toContain(".env");
  });
});

describe("dependency boundaries", () => {
  it("lets contracts import nothing from Karigar", () => {
    const specs = sourceFiles("contracts").flatMap((file) =>
      importSpecifiers(readFileSync(file, "utf8")),
    );
    expect(specs.filter((spec) => spec.startsWith("@karigar/"))).toEqual([]);
  });

  it("keeps core off the filesystem, the network, vendor SDKs, adapters, and hosts", () => {
    const specs = sourceFiles("core").flatMap((file) => importSpecifiers(readFileSync(file, "utf8")));
    for (const spec of specs) {
      expect(CORE_IO).not.toContain(spec);
      expect(VENDOR_PREFIXES.some((prefix) => spec === prefix || spec.startsWith(prefix))).toBe(false);
      expect(ADAPTERS.map((name) => `@karigar/${name}`)).not.toContain(spec);
      expect(HOSTS.map((name) => `@karigar/${name}`)).not.toContain(spec);
      expect(["@karigar/server", "@karigar/web"]).not.toContain(spec);
    }
  });

  it("stops an adapter from importing another adapter or a host", () => {
    for (const folder of ADAPTERS) {
      const specs = sourceFiles(folder).flatMap((file) => importSpecifiers(readFileSync(file, "utf8")));
      for (const spec of specs) {
        const otherAdapters = ADAPTERS.filter((name) => name !== folder).map((name) => `@karigar/${name}`);
        expect(otherAdapters).not.toContain(spec);
        expect(["@karigar/cli", "@karigar/sdk", "@karigar/server", "@karigar/web"]).not.toContain(spec);
      }
    }
  });
});
