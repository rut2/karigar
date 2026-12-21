import { createApplication, type ApplicationDeps } from "@karigar/application";

export const packageName = "@karigar/sdk";

const required = ["store", "runtime", "integration"] as const;

export function createKarigar(deps: Partial<ApplicationDeps> & Pick<ApplicationDeps, "approvers" | "allowProductionDeployment" | "shared">) {
  for (const key of required) {
    if (!deps[key]) throw new Error(`missing port ${key}`);
  }
  return createApplication(deps as ApplicationDeps);
}
