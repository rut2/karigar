import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

const pack = `schemaVersion: 1
kind: karigar.pack
id: project
version: 1.0.0
contents:
  roles: ./roles
  skills: ./skills
  workflows: ./workflows
  ceremonies: ./ceremonies
  policies: ./policies
`;

export function initProject(directory: string): { wrote: string[] } {
  const target = path.join(directory, ".karigar", "pack.yaml");
  if (existsSync(target)) return { wrote: [] };
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, pack);
  return { wrote: [target] };
}
