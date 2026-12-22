import type { SecretBroker } from "@karigar/contracts";

export function createEnvSecretBroker(env: NodeJS.ProcessEnv): SecretBroker {
  return {
    resolve(ref: string) {
      const match = /^(env|os):([A-Z0-9_]+)$/.exec(ref);
      const name = match?.[2];
      const value = name ? env[name] : undefined;
      if (!match || !value) return { error: "auth" };
      return { handle: value };
    },
  };
}
