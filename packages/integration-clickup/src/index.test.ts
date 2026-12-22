import { expect, it } from "vitest";
import { createClickUpBroker } from "./index.ts";

const token = "pk_super_secret";

function response(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

it("maps a list payload onto the contract task and sends the comment key", async () => {
  const requests: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fetchMock: typeof fetch = async (url, init) => {
    requests.push({ url: String(url), init });
    if (String(url).includes("/task?")) {
      return response(200, {
        tasks: [
          {
            id: "t1",
            name: "Ship the preview",
            text_content: "Plain acceptance text",
            description: "markdown",
            url: "https://app.clickup.com/t/t1",
            date_updated: 1700000000000,
            status: { status: "Ready" },
            tags: [{ name: "karigar" }, { name: "" }],
          },
          { name: "skip me" },
          {
            id: "t2",
            name: "Fallback",
            text_content: "",
            description: "From markdown",
            status: "Open",
            tags: [],
          },
        ],
      });
    }
    if (String(url).includes("/list/")) {
      return response(200, {
        id: "list-1",
        name: "Board",
        statuses: [{ status: "Ready" }, { status: "Open" }],
      });
    }
    return response(200, {});
  };
  const broker = createClickUpBroker({
    fetch: fetchMock,
    token,
    baseUrl: "https://api.clickup.com/",
  });
  const listed = await broker.listOpen("list 1");
  expect(listed.outcome).toBe("succeeded");
  if (listed.outcome !== "succeeded") return;
  expect(listed.listName).toBe("Board");
  expect(listed.statuses).toEqual(["Ready", "Open"]);
  expect(listed.tasks[0]).toMatchObject({
    id: "t1",
    description: "Plain acceptance text",
    status: "Ready",
    tags: ["karigar"],
    updatedAt: "1700000000000",
  });
  expect(listed.tasks[1]).toMatchObject({
    id: "t2",
    description: "From markdown",
    url: "https://app.clickup.com/t/t2",
  });
  expect(requests[0]?.url).toBe("https://api.clickup.com/api/v2/list/list%201");
  expect(requests[1]?.url).toContain("include_closed=false");
  const comment = await broker.comment("comment:clickup:t1:start", {
    taskId: "t1",
    text: "karigar-run t1",
  });
  expect(comment.outcome).toBe("succeeded");
  const posted = requests[2];
  expect(posted?.init?.method).toBe("POST");
  const headers = posted?.init?.headers as Record<string, string>;
  expect(headers.Authorization).toBe(token);
  expect(headers["Idempotency-Key"]).toBe("comment:clickup:t1:start");
  expect(posted?.init?.body).toBe(
    JSON.stringify({
      comment_text: "karigar-run t1",
      idempotency_key: "comment:clickup:t1:start",
    }),
  );
  expect(broker.dryRun({})).toEqual({ writes: 0 });
});

it("hides the token when ClickUp rejects the call", async () => {
  const fetchMock: typeof fetch = async () =>
    response(401, { err: token, ECODE: "OAUTH_021" });
  const broker = createClickUpBroker({ fetch: fetchMock, token });
  const listed = await broker.listOpen("list-1");
  expect(listed).toEqual({ outcome: "unauthorized", error: "unauthorized" });
  expect(JSON.stringify(listed)).not.toContain(token);
});

it("treats throttling and network failures as unknown", async () => {
  const throttled: typeof fetch = async () => response(429, { err: token });
  const limited = await createClickUpBroker({
    fetch: throttled,
    token,
  }).listOpen("list-1");
  expect(limited).toEqual({ outcome: "unknown", error: "unknown" });
  expect(JSON.stringify(limited)).not.toContain(token);
  const broken: typeof fetch = async () => {
    throw new Error(`network ${token}`);
  };
  const failed = await createClickUpBroker({ fetch: broken, token }).comment(
    "comment:clickup:t1:start",
    {
      taskId: "t1",
      text: "karigar-run t1",
    },
  );
  expect(failed).toEqual({ outcome: "unknown", error: "unknown" });
  expect(JSON.stringify(failed)).not.toContain(token);
});
