import { existsSync } from "node:fs";
import path from "node:path";

export function workflowFile(base: string): string {
  const bundled = path.join(base, "workflows", "feature.json");
  if (existsSync(bundled)) return bundled;
  return path.resolve(base, "../../workflows/feature.json");
}

export function skillFile(base: string, role: string): string {
  const bundled = path.join(base, "skills", `${role}.md`);
  if (existsSync(bundled)) return bundled;
  return path.resolve(base, "../../team-default/skills", `${role}.md`);
}
