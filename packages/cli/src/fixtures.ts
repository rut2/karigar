import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function here(): string {
  return path.dirname(fileURLToPath(import.meta.url));
}

export function fixtureFile(...parts: string[]): string {
  const bundled = path.join(here(), "fixtures", ...parts);
  if (existsSync(bundled)) return bundled;
  return path.resolve(here(), "../../../tests/fixtures", ...parts);
}
