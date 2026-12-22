export const packageName = "@karigar/cli";

export { doctorJson, doctorReport, failureClasses } from "./doctor.ts";
export type { DoctorReport, FailureClass, ProbeResult } from "./doctor.ts";
export {
  formatOnboarding,
  nextOnboardingStep,
  onboardCommand,
  redactRemote,
} from "./onboard.ts";
export type { OnboardFacts, OnboardIO, OnboardReport } from "./onboard.ts";
export { initProject } from "./init.ts";
export { run } from "./main.ts";
export { runMockWorkflow } from "./mock-workflow.ts";
export { redact } from "./redact.ts";
