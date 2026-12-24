export function waitSentence(status: string): string {
  if (status === "waiting_human") return "Tell me your answer.";
  if (status === "waiting_approval") return "A gate is waiting.";
  return "";
}

export function spendSentence(input?: {
  maxKnownCost?: number;
  lastReportedCost?: number;
  currency?: string;
}): string {
  if (input?.lastReportedCost === undefined || input.maxKnownCost === undefined || !input.currency) {
    return "Spend was not reported.";
  }
  const line = `Last reported cost: ${input.lastReportedCost} ${input.currency}`;
  if (input.lastReportedCost >= input.maxKnownCost * 0.8 && input.lastReportedCost <= input.maxKnownCost) {
    return `${line}. Warning: 80% of the limit.`;
  }
  return line;
}

export function shipSentence(): string {
  return "Production was not deployed.";
}

export type BoardRun = { id: string; status: string } | null | undefined;
export type BoardLine = { roleId?: string; startedRunId?: string };
export type RoleLabel = "Active" | "Waiting on you" | "Queued" | "Idle";

const ACTIVE_STATUS = new Set(["created", "planning", "running"]);
const WAITING_STATUS = new Set(["waiting_human", "waiting_approval"]);

export function matchedRole(run: BoardRun, backlog: readonly BoardLine[]): string | undefined {
  if (!run) return undefined;
  return backlog.find((item) => item.startedRunId === run.id && item.roleId)?.roleId;
}

export function roleState(run: BoardRun, backlog: readonly BoardLine[], roleId: string): RoleLabel {
  if (run && matchedRole(run, backlog) === roleId) {
    if (WAITING_STATUS.has(run.status)) return "Waiting on you";
    if (ACTIVE_STATUS.has(run.status)) return "Active";
  }
  if (backlog.some((item) => item.roleId === roleId && !item.startedRunId)) return "Queued";
  return "Idle";
}

export function wakeSentence(result: string | undefined): string {
  if (result === "started") return "The last wake started the next requirement.";
  if (result === "active") return "The last wake skipped because a run is active.";
  if (result === "waiting") return "The last wake skipped because a person is waiting.";
  if (result === "same-window") return "The last wake skipped because this window already started work.";
  if (result === "idle") return "The last wake found nothing queued.";
  return "No wake has run yet.";
}
