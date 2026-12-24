import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { dispatch } from "./main.ts";

const directories: string[] = [];
const token = "pk_cli_secret";

function workspace(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-watch-"));
  directories.push(directory);
  mkdirSync(path.join(directory, ".karigar"));
  writeFileSync(
    path.join(directory, ".karigar", "clickup.yaml"),
    [
      "workspaceId: w1",
      "listId: list-1",
      "tokenRef: env:CLICKUP_TOKEN",
      "syncMode: polling",
      "intakeStatus: Ready",
      "intakeTag: karigar",
      "",
    ].join("\n"),
  );
  return directory;
}

function fetchReady(commentUrls: string[]): typeof fetch {
  return async (url, init) => {
    const target = String(url);
    if (init?.method === "POST") commentUrls.push(target);
    if (target.includes("/task?")) {
      return new Response(
        JSON.stringify({
          tasks: [
            {
              id: "t1",
              name: "Ship the preview",
              text_content: "Acceptance criteria for the preview.",
              url: "https://app.clickup.com/t/t1",
              date_updated: "2026-12-22T00:00:00.000Z",
              status: { status: "Ready" },
              tags: [{ name: "karigar" }],
            },
          ],
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        id: "list-1",
        name: "Board",
        statuses: [{ status: "Ready" }],
      }),
      { status: 200 },
    );
  };
}

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

it("starts develop once for a ready task and holds the queue on the next poll", async () => {
  const directory = workspace();
  const comments: string[] = [];
  let develops = 0;
  const deps = {
    env: { CLICKUP_TOKEN: token },
    fetch: fetchReady(comments),
    develop: (dir: string) => {
      develops += 1;
      mkdirSync(path.join(dir, ".karigar-local"), { recursive: true });
      writeFileSync(
        path.join(dir, ".karigar-local", "develop.json"),
        JSON.stringify({
          runId: "develop",
          state: "running",
          pullRequestUrl: "",
        }),
      );
      return { exitCode: 0, stdout: "{}" };
    },
  };
  const first = await dispatch(["watch", "clickup", "--once"], directory, deps);
  const second = await dispatch(
    ["watch", "clickup", "--once"],
    directory,
    deps,
  );
  expect(first.exitCode).toBe(0);
  expect(JSON.parse(first.stdout).perform).toContain("startDevelop");
  expect(develops).toBe(1);
  expect(comments).toHaveLength(1);
  expect(
    readFileSync(path.join(directory, ".karigar", "requirement.md"), "utf8"),
  ).toContain("Source: ClickUp t1");
  expect(first.stdout).not.toContain(token);
  expect(JSON.parse(second.stdout).perform).toEqual([]);
  expect(develops).toBe(1);
  expect(
    JSON.parse(
      readFileSync(
        path.join(directory, ".karigar-local", "intake-board.json"),
        "utf8",
      ),
    ),
  ).toEqual({
    tag: "karigar",
    cards: [
      {
        id: "t1",
        name: "Ship the preview",
        url: "https://app.clickup.com/t/t1",
        column: "doing",
        detail: "Run develop.",
      },
    ],
  });
});

it("does not write the requirement or the watch file on a dry run", async () => {
  const directory = workspace();
  const comments: string[] = [];
  const result = await dispatch(
    ["watch", "clickup", "--once", "--dry-run"],
    directory,
    {
      env: { CLICKUP_TOKEN: token },
      fetch: fetchReady(comments),
      develop: () => {
        throw new Error("develop");
      },
    },
  );
  expect(result.exitCode).toBe(0);
  expect(comments).toEqual([]);
  expect(existsSync(path.join(directory, ".karigar", "requirement.md"))).toBe(
    false,
  );
  expect(
    existsSync(path.join(directory, ".karigar-local", "clickup-watch.json")),
  ).toBe(false);
  expect(
    existsSync(path.join(directory, ".karigar-local", "intake-board.json")),
  ).toBe(false);
  expect(result.stdout).not.toContain(token);
});

it("writes nothing when ClickUp rejects the token", async () => {
  const directory = workspace();
  const result = await dispatch(["watch", "clickup", "--once"], directory, {
    env: { CLICKUP_TOKEN: token },
    fetch: async () =>
      new Response(JSON.stringify({ err: token }), { status: 401 }),
    develop: () => {
      throw new Error("develop");
    },
  });
  expect(result.exitCode).toBe(1);
  expect(JSON.parse(result.stdout)).toEqual({ outcome: "blocked" });
  expect(
    existsSync(path.join(directory, ".karigar-local", "clickup-watch.json")),
  ).toBe(false);
  expect(result.stdout).not.toContain(token);
});

it("prints the list on a dry-run connect and writes nothing", async () => {
  const directory = workspace();
  const result = await dispatch(
    ["integration", "connect", "clickup", "--dry-run"],
    directory,
    {
      env: { CLICKUP_TOKEN: token },
      fetch: fetchReady([]),
    },
  );
  expect(JSON.parse(result.stdout)).toEqual({
    listId: "list-1",
    listName: "Board",
    statuses: ["Ready"],
    writes: 0,
  });
  expect(
    existsSync(path.join(directory, ".karigar-local", "clickup-watch.json")),
  ).toBe(false);
  expect(result.stdout).not.toContain(token);
});
