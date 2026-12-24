export const packageName = "@karigar/application";

export { createApplication } from "./service.ts";
export { watchIntake } from "./watch.ts";
export type { IntakeBroker, WatchIntakeResult } from "./watch.ts";
export type {
  AnswerNote,
  ApplicationDeps,
  CeremonyNote,
  CommandResult,
  IntegrationPort,
  ModelRoute,
  ProjectBudget,
  QueuedRequirement,
  RoleBudget,
  RuntimePort,
  SprintProposal,
  SprintState,
  StateStore,
  StoredRun,
  WakeMark,
  WakeTickResult,
} from "./service.ts";
