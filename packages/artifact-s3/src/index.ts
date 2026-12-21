import { createHash } from "node:crypto";

export const packageName = "@karigar/artifact-s3";

export type ObjectClient = {
  put(key: string, bytes: Uint8Array): void;
  get(key: string): Uint8Array | undefined;
};

export function createObjectStore(client: ObjectClient) {
  return {
    put(bytes: Uint8Array) {
      const hash = createHash("sha256").update(bytes).digest("hex");
      client.put(hash, bytes);
      return { hash };
    },
    get(hash: string) {
      return client.get(hash);
    },
  };
}
