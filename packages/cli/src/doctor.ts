import { redact } from "./redact.ts";

export const failureClasses = ["installation", "auth", "capability", "permission", "connectivity"] as const;
export type FailureClass = (typeof failureClasses)[number];

export type ProbeResult = {
  id: string;
  ok: boolean;
  required: boolean;
  failureClass: FailureClass;
  message: string;
};

export type DoctorReport = {
  ok: boolean;
  failureClass?: FailureClass;
  diagnoses: Array<{
    id: string;
    ok: boolean;
    failureClass?: FailureClass;
    message: string;
  }>;
};

export function doctorReport(probes: ProbeResult[], secrets: readonly string[] = []): DoctorReport {
  const diagnoses = probes.map((probe) => {
    const message = redact(probe.message, secrets);
    if (probe.ok) return { id: probe.id, ok: true, message };
    return { id: probe.id, ok: false, failureClass: probe.failureClass, message };
  });
  const requiredFailed = probes.find((probe) => probe.required && !probe.ok);
  const anyFailed = probes.find((probe) => !probe.ok);
  const report: DoctorReport = {
    ok: !requiredFailed,
    diagnoses,
  };
  if (anyFailed) report.failureClass = anyFailed.failureClass;
  return report;
}

export function doctorJson(probes: ProbeResult[], secrets: readonly string[] = []): string {
  return JSON.stringify(doctorReport(probes, secrets));
}
