import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const packageName = "@karigar/artifact-fs";

export function hashBytes(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function createArtifactStore(directory: string) {
  mkdirSync(directory, { recursive: true });
  return {
    put(bytes: Uint8Array, filename?: string) {
      const hash = hashBytes(bytes);
      const file = path.join(directory, hash);
      if (!existsSync(file)) writeFileSync(file, bytes);
      return { hash, storageUri: file, filename };
    },
    get(hash: string) {
      const file = path.join(directory, hash);
      if (!existsSync(file)) return undefined;
      return readFileSync(file);
    },
    matches(hash: string) {
      const bytes = this.get(hash);
      if (!bytes) return false;
      return hashBytes(bytes) === hash;
    },
  };
}
