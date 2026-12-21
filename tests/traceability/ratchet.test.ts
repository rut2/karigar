import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const idInTitle = /\[([A-Z][A-Z0-9]+(?:-[A-Z0-9]+)+)\]/g;

export function titlesFromSource(source: string): string[] {
  const titles: string[] = [];
  for (const match of source.matchAll(/(?:^|\s)(?:it|test)\(\s*(["'`])([\s\S]*?)\1/g)) {
    const title = match[2];
    if (title) titles.push(title);
  }
  return titles;
}

export function idsInTitles(titles: readonly string[]): Set<string> {
  const ids = new Set<string>();
  for (const title of titles) {
    for (const match of title.matchAll(idInTitle)) {
      if (match[1]) ids.add(match[1]);
    }
  }
  return ids;
}

export function catalogIds(markdown: string): Set<string> {
  const ids = new Set<string>();
  for (const match of markdown.matchAll(/`([A-Z][A-Z0-9]+(?:-[A-Z0-9]+)+)`/g)) {
    if (match[1]) ids.add(match[1]);
  }
  return ids;
}

export function isCatalogId(id: string, catalog: ReadonlySet<string>): boolean {
  if (catalog.has(id)) return true;
  return /^UNIT-CONTRACT-[A-Z0-9]+-FIELDS$/.test(id);
}

export function ratchetProblems(required: readonly string[], found: ReadonlySet<string>, catalog: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const id of required) {
    if (!found.has(id)) problems.push(`missing required id ${id}`);
  }
  for (const id of found) {
    if (!isCatalogId(id, catalog)) problems.push(`unknown id ${id}`);
  }
  return problems;
}

function testFiles(directory: string): string[] {
  if (!statSafe(directory)) return [];
  const found: string[] = [];
  const walk = (current: string) => {
    for (const entry of readdirSync(current)) {
      if (entry === "node_modules" || entry === "dist") continue;
      const full = path.join(current, entry);
      const info = statSync(full);
      if (info.isDirectory()) walk(full);
      else if (entry.endsWith(".test.ts")) found.push(full);
    }
  };
  walk(directory);
  return found;
}

function statSafe(directory: string): boolean {
  try {
    return statSync(directory).isDirectory();
  } catch {
    return false;
  }
}

describe("traceability ratchet", () => {
  it("fails a missing required id and an id the catalog does not list", () => {
    const catalog = new Set(["HOST-CLI-DOCTOR"]);
    const found = idsInTitles(["[HOST-CLI-DOCTOR] runs", "[NOT-A-CATALOG-ID] no"]);
    expect(ratchetProblems(["HOST-CLI-DOCTOR", "E2E-AT-01"], found, catalog)).toEqual([
      "missing required id E2E-AT-01",
      "unknown id NOT-A-CATALOG-ID",
    ]);
    expect(titlesFromSource('it("plain")')).toEqual(["plain"]);
    expect(isCatalogId("UNIT-CONTRACT-DEC-FIELDS", catalog)).toBe(true);
  });

  it("matches the active M0 ids to test titles and the catalog", () => {
    const required = readFileSync(path.join(root, "tests/traceability/required-ids.txt"), "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));
    const titles = [...testFiles(path.join(root, "packages")), ...testFiles(path.join(root, "tests"))].flatMap(
      (file) => titlesFromSource(readFileSync(file, "utf8")),
    );
    const catalog = catalogIds(readFileSync(path.join(root, "docs/qa/test-catalog.md"), "utf8"));
    expect(ratchetProblems(required, idsInTitles(titles), catalog)).toEqual([]);
  });
});
