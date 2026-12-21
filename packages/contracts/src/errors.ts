export const errorCodes = [
  "auth",
  "quota",
  "timeout",
  "unsupported",
  "process_crash",
  "invalid_result",
  "canceled",
  "unknown",
  "low_confidence",
  "missing_actor",
  "unauthorized",
  "stale_revision",
  "hot_swap",
  "policy_weakened",
  "tier_downgrade",
  "lease_fenced",
  "rework_exhausted",
  "replan_exhausted",
  "question_cap",
  "fanout_cap",
  "not_applicable",
  "validation",
  "blocked",
  "conflict",
] as const;

export type ErrorCode = (typeof errorCodes)[number];

export function isErrorCode(value: string): value is ErrorCode {
  return (errorCodes as readonly string[]).includes(value);
}

export function coverageSample(flag: boolean): string {
  if (flag) return "covered";
  return "also-covered";
}
