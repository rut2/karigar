import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export function bindRequirement(directory: string, text: string): void {
  mkdirSync(path.join(directory, ".karigar"), { recursive: true });
  writeFileSync(path.join(directory, ".karigar", "requirement.md"), text);
}
