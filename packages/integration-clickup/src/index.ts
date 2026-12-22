import type {
  IntakeCommentResult,
  IntakeListResult,
  IntakeTask,
  IntegrationBroker,
} from "@karigar/contracts";

export const packageName = "@karigar/integration-clickup";

type CallResult =
  | { outcome: "succeeded"; json: unknown }
  | { outcome: "unauthorized"; error: "unauthorized" }
  | { outcome: "unknown"; error: "unknown" };

function recordOf(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  return value as Record<string, unknown>;
}

function mapTask(value: unknown): IntakeTask | undefined {
  const record = recordOf(value);
  if (!record || typeof record.id !== "string" || record.id.length === 0)
    return undefined;
  const statusRecord = recordOf(record.status);
  const status =
    typeof record.status === "string"
      ? record.status
      : typeof statusRecord?.status === "string"
        ? statusRecord.status
        : "";
  if (!status) return undefined;
  const text =
    typeof record.text_content === "string" ? record.text_content : "";
  const markdown =
    typeof record.description === "string" ? record.description : "";
  const tags = Array.isArray(record.tags)
    ? record.tags.flatMap((tag) => {
        const item = recordOf(tag);
        return item && typeof item.name === "string" && item.name
          ? [item.name]
          : [];
      })
    : [];
  const updated = record.date_updated;
  const name =
    typeof record.name === "string" && record.name ? record.name : record.id;
  const url =
    typeof record.url === "string" && record.url
      ? record.url
      : `https://app.clickup.com/t/${record.id}`;
  return {
    id: record.id,
    name,
    status,
    tags,
    description: text || markdown,
    updatedAt:
      typeof updated === "string" || typeof updated === "number"
        ? String(updated)
        : "0",
    url,
  };
}

export function createClickUpBroker(options: {
  fetch: typeof fetch;
  token: string;
  baseUrl?: string;
}): IntegrationBroker {
  const base = (options.baseUrl ?? "https://api.clickup.com").replace(
    /\/$/,
    "",
  );
  async function call(
    url: string,
    init?: { method?: string; headers?: Record<string, string>; body?: string },
  ): Promise<CallResult> {
    try {
      const response = await options.fetch(url, {
        method: init?.method,
        body: init?.body,
        headers: {
          Authorization: options.token,
          "Content-Type": "application/json",
          ...init?.headers,
        },
      });
      if (response.status === 401)
        return { outcome: "unauthorized", error: "unauthorized" };
      if (!response.ok) return { outcome: "unknown", error: "unknown" };
      return { outcome: "succeeded", json: await response.json() };
    } catch {
      return { outcome: "unknown", error: "unknown" };
    }
  }
  return {
    upsert() {
      return { outcome: "unknown" };
    },
    reconcile() {
      return { outcome: "unknown" };
    },
    dryRun() {
      return { writes: 0 };
    },
    async listOpen(listId: string): Promise<IntakeListResult> {
      const encoded = encodeURIComponent(listId);
      const list = await call(`${base}/api/v2/list/${encoded}`);
      if (list.outcome !== "succeeded") return list;
      const tasks = await call(
        `${base}/api/v2/list/${encoded}/task?include_closed=false`,
      );
      if (tasks.outcome !== "succeeded") return tasks;
      const body = recordOf(list.json);
      const statuses = Array.isArray(body?.statuses)
        ? body.statuses.flatMap((item) => {
            const status = recordOf(item);
            return status && typeof status.status === "string"
              ? [status.status]
              : [];
          })
        : [];
      const taskBody = recordOf(tasks.json);
      return {
        outcome: "succeeded",
        listName: body && typeof body.name === "string" ? body.name : "",
        statuses,
        tasks: Array.isArray(taskBody?.tasks)
          ? taskBody.tasks.flatMap((item) => {
              const task = mapTask(item);
              return task ? [task] : [];
            })
          : [],
      };
    },
    async comment(
      key: string,
      body: { taskId: string; text: string },
    ): Promise<IntakeCommentResult> {
      const result = await call(
        `${base}/api/v2/task/${encodeURIComponent(body.taskId)}/comment`,
        {
          method: "POST",
          headers: { "Idempotency-Key": key },
          body: JSON.stringify({
            comment_text: body.text,
            idempotency_key: key,
          }),
        },
      );
      if (result.outcome === "succeeded") return { outcome: "succeeded" };
      return result;
    },
  };
}

export function acceptWebhook(
  seen: Map<string, string>,
  input: { id: string; signatureOk: boolean },
) {
  if (!input.signatureOk)
    return { accepted: false as const, error: "unauthorized" as const };
  const existing = seen.get(input.id);
  if (existing)
    return {
      accepted: true as const,
      duplicate: true as const,
      runId: existing,
    };
  const runId = `run-${seen.size + 1}`;
  seen.set(input.id, runId);
  return { accepted: true as const, duplicate: false as const, runId };
}

export function doneStatusPassesGate(gate: "pass" | "fail"): boolean {
  return gate === "pass";
}
