export const packageName = "@karigar/application";

export { createApplication } from "./service.ts";
export { watchIntake } from "./watch.ts";
export type { IntakeBroker, WatchIntakeResult } from "./watch.ts";
export type {
  ApplicationDeps,
  CeremonyNote,
  CommandResult,
  IntegrationPort,
  ModelRoute,
  RuntimePort,
  SprintProposal,
  SprintState,
  StateStore,
  StoredRun,
} from "./service.ts";
