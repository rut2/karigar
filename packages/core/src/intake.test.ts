import { expect, it } from "vitest";
import {
  intakeCommentKey,
  type IntakeTask,
  type IntakeWatchState,
} from "@karigar/contracts";
import {
  compareIntakeTasks,
  emptyIntakeWatch,
  planIntakeBoard,
  planIntakeTick,
  type DevelopView,
} from "./intake.ts";

function task(id: string, patch: Partial<IntakeTask> = {}): IntakeTask {
  return {
    id,
    name: patch.name ?? id,
    status: patch.status ?? "Ready",
    tags: patch.tags ?? ["karigar"],
    description: patch.description ?? "Acceptance criteria for the preview.",
    updatedAt: patch.updatedAt ?? "2026-12-22T00:00:00.000Z",
    url: patch.url ?? `https://app.clickup.com/t/${id}`,
  };
}

function tick(
  tasks: IntakeTask[],
  develop: DevelopView["status"],
  state: IntakeWatchState = emptyIntakeWatch(),
  extra: Partial<DevelopView> = {},
) {
  return planIntakeTick({
    state,
    tasks,
    develop: { status: develop, ...extra },
    intakeStatus: "Ready",
    intakeTag: "karigar",
  });
}

it("starts the oldest ready tagged task with a claim, a requirement, and one develop", () => {
  const planned = tick(
    [
      task("later", { updatedAt: "2026-12-23T00:00:00.000Z" }),
      task("older", { updatedAt: "2026-12-21T00:00:00.000Z" }),
    ],
    "idle",
  );
  const start = planned.effects.filter(
    (effect) => effect.type === "startDevelop",
  );
  const bind = planned.effects.find(
    (effect) => effect.type === "bindRequirement",
  );
  expect(start).toEqual([{ type: "startDevelop", taskId: "older" }]);
  expect(bind).toMatchObject({ taskId: "older" });
  expect(bind && bind.type === "bindRequirement" ? bind.text : "").toContain(
    "Source: ClickUp older",
  );
  expect(planned.state.activeTaskId).toBe("older");
  expect(planned.state.comments[intakeCommentKey("older", "start")]).toBe(
    "unknown",
  );
  expect(
    planned.effects.some(
      (effect) => effect.type === "startDevelop" && effect.taskId === "later",
    ),
  ).toBe(false);
});

it("starts an open tagged task when no intake status is configured", () => {
  const planned = planIntakeTick({
    state: emptyIntakeWatch(),
    tasks: [task("open", { status: "in progress", tags: ["karigar-ready"] })],
    develop: { status: "idle" },
    intakeTag: "karigar-ready",
  });
  expect(planned.effects).toEqual(
    expect.arrayContaining([{ type: "startDevelop", taskId: "open" }]),
  );
  expect(planned.state.activeTaskId).toBe("open");
});

it("still waits for Ready when an intake status is configured", () => {
  const planned = planIntakeTick({
    state: emptyIntakeWatch(),
    tasks: [task("open", { status: "in progress", tags: ["karigar"] })],
    develop: { status: "idle" },
    intakeStatus: "Ready",
    intakeTag: "karigar",
  });
  expect(planned.effects).toEqual([
    {
      type: "comment",
      key: intakeCommentKey("open", "wait:status"),
      taskId: "open",
      text: "karigar-readiness status",
    },
  ]);
  expect(planned.state.activeTaskId).toBeNull();
});

it("comments on an open task that is missing the tag and does not start it", () => {
  const planned = tick([task("open", { status: "Open", tags: [] })], "idle");
  expect(planned.effects.map((effect) => effect.type)).toEqual(["comment"]);
  expect(planned.effects[0]).toMatchObject({
    text: "karigar-readiness status tag",
    key: intakeCommentKey("open", "wait:status,tag"),
  });
  expect(planned.state.activeTaskId).toBeNull();
});

it("ignores a closed task", () => {
  const planned = tick(
    [task("done", { status: "Closed", tags: [], description: "" })],
    "idle",
  );
  expect(planned.effects).toEqual([]);
  expect(planned.state).toEqual(emptyIntakeWatch());
});

it("comments when a ready tagged task has a blank description", () => {
  const planned = tick([task("empty", { description: "  " })], "idle");
  expect(planned.effects).toEqual([
    {
      type: "comment",
      key: intakeCommentKey("empty", "wait:description"),
      taskId: "empty",
      text: "karigar-readiness description",
    },
  ]);
});

it("does not start a second task while develop is waiting, running, or blocked", () => {
  const state: IntakeWatchState = {
    claims: { current: { marker: "start", comment: "posted" } },
    comments: { [intakeCommentKey("current", "start")]: "posted" },
    activeTaskId: "current",
  };
  for (const status of ["waiting_human", "running", "blocked"] as const) {
    const planned = tick(
      [
        task("current"),
        task("next", { updatedAt: "2026-12-21T00:00:00.000Z" }),
      ],
      status,
      state,
    );
    expect(
      planned.effects.some((effect) => effect.type === "startDevelop"),
    ).toBe(false);
    expect(planned.state.activeTaskId).toBe("current");
  }
});

it("omits a posted comment and emits an unknown comment again", () => {
  const postedKey = intakeCommentKey("open", "wait:status,tag");
  const unknownKey = intakeCommentKey("other", "wait:status,tag");
  const planned = tick(
    [
      task("open", { status: "Open", tags: [] }),
      task("other", {
        status: "Open",
        tags: [],
        updatedAt: "2026-12-23T00:00:00.000Z",
      }),
    ],
    "idle",
    {
      claims: {},
      comments: { [postedKey]: "posted", [unknownKey]: "unknown" },
      activeTaskId: null,
    },
  );
  const keys = planned.effects
    .filter((effect) => effect.type === "comment")
    .map((effect) => effect.key);
  expect(keys).toEqual([unknownKey]);
  expect(planned.state.comments[postedKey]).toBe("posted");
  expect(planned.state.comments[unknownKey]).toBe("unknown");
});

it("resumes a posted claim without a second comment or a second requirement", () => {
  const key = intakeCommentKey("current", "start");
  const planned = tick(
    [task("current"), task("older", { updatedAt: "2026-12-20T00:00:00.000Z" })],
    "idle",
    {
      claims: { current: { marker: "start", comment: "posted" } },
      comments: { [key]: "posted" },
      activeTaskId: "current",
    },
  );
  expect(planned.effects).toEqual([
    { type: "startDevelop", taskId: "current" },
  ]);
  expect(planned.state.claims.current?.comment).toBe("posted");
});

it("archives a completed develop and starts the next ready task", () => {
  const planned = tick(
    [task("current"), task("next", { updatedAt: "2026-12-23T00:00:00.000Z" })],
    "completed",
    {
      claims: { current: { marker: "start", comment: "posted" } },
      comments: { [intakeCommentKey("current", "start")]: "posted" },
      activeTaskId: "current",
    },
  );
  expect(planned.effects.map((effect) => effect.type)).toEqual([
    "comment",
    "archiveDevelop",
    "bindRequirement",
    "startDevelop",
  ]);
  expect(planned.effects[1]).toEqual({
    type: "archiveDevelop",
    previousTaskId: "current",
  });
  expect(planned.state.activeTaskId).toBe("next");
});

it("leaves a completed develop in place when no other task is ready", () => {
  const planned = tick([task("current")], "completed", {
    claims: { current: { marker: "start", comment: "posted" } },
    comments: { [intakeCommentKey("current", "start")]: "posted" },
    activeTaskId: "current",
  });
  expect(planned.effects).toEqual([]);
  expect(planned.state.activeTaskId).toBe("current");
});

it("caps new comments at five and keeps the claim comment", () => {
  const waiting = ["a", "b", "c", "d", "e"].map((id, index) =>
    task(id, {
      status: "Open",
      tags: [],
      updatedAt: `2026-12-2${index}T00:00:00.000Z`,
    }),
  );
  const planned = tick(
    [...waiting, task("ready", { updatedAt: "2026-12-29T00:00:00.000Z" })],
    "idle",
  );
  const comments = planned.effects.filter(
    (effect) => effect.type === "comment",
  );
  expect(comments).toHaveLength(5);
  expect(comments[0]).toMatchObject({
    taskId: "ready",
    text: "karigar-run ready",
  });
  expect(
    planned.effects.some(
      (effect) => effect.type === "startDevelop" && effect.taskId === "ready",
    ),
  ).toBe(true);
  expect(comments.some((effect) => effect.taskId === "e")).toBe(false);
});

it("posts one report comment for the active task when a pull request url exists", () => {
  const state: IntakeWatchState = {
    claims: { current: { marker: "start", comment: "posted" } },
    comments: { [intakeCommentKey("current", "start")]: "posted" },
    activeTaskId: "current",
  };
  const planned = tick([task("current")], "running", state, {
    runId: "develop",
    pullRequestUrl: "https://github.com/acme/repo/pull/7",
  });
  expect(planned.effects).toEqual([
    {
      type: "comment",
      key: intakeCommentKey(
        "current",
        "report:https://github.com/acme/repo/pull/7",
      ),
      taskId: "current",
      text: "karigar-report develop https://github.com/acme/repo/pull/7",
    },
  ]);
  const posted: IntakeWatchState = {
    ...planned.state,
    comments: {
      ...planned.state.comments,
      [intakeCommentKey(
        "current",
        "report:https://github.com/acme/repo/pull/7",
      )]: "posted",
    },
  };
  const again = tick([task("current")], "running", posted, {
    runId: "develop",
    pullRequestUrl: "https://github.com/acme/repo/pull/7",
  });
  expect(again.effects).toEqual([]);
});

it("sorts equal timestamps by id and skips a report without a run id", () => {
  const planned = tick(
    [
      task("b", { updatedAt: "2026-12-22T00:00:00.000Z" }),
      task("a", { updatedAt: "2026-12-22T00:00:00.000Z" }),
    ],
    "completed",
    emptyIntakeWatch(),
    { pullRequestUrl: "https://github.com/acme/repo/pull/1" },
  );
  expect(
    planned.effects.find((effect) => effect.type === "startDevelop"),
  ).toMatchObject({ taskId: "a" });
  expect(
    planned.effects.some(
      (effect) =>
        effect.type === "comment" && effect.text.startsWith("karigar-report"),
    ),
  ).toBe(false);
});

it("places tagged tasks on the board and keeps a finished run", () => {
  const board = planIntakeBoard({
    tag: "karigar-ready",
    tasks: [
      task("gap", {
        status: "Open",
        tags: ["karigar-ready"],
        description: " ",
        updatedAt: "2026-12-24T00:00:00.000Z",
      }),
      task("live", {
        status: "Open",
        tags: ["karigar-ready"],
        name: "Ship the preview",
        updatedAt: "2026-12-23T00:00:00.000Z",
      }),
      task("other", { tags: [] }),
      task("closed", { status: "Closed", tags: ["karigar-ready"] }),
    ],
    activeTaskId: "live",
    develop: {
      status: "running",
      runId: "develop",
      completed: ["plan"],
      stageId: "implement",
      pullRequestUrl: "https://github.com/acme/repo/pull/7",
    },
    archived: [
      {
        taskId: "old",
        completed: ["plan"],
        stageId: null,
        runId: "develop",
        pullRequestUrl: "https://github.com/acme/repo/pull/3",
      },
    ],
  });
  expect(board).toEqual({
    tag: "karigar-ready",
    cards: [
      {
        id: "gap",
        name: "gap",
        url: "https://app.clickup.com/t/gap",
        column: "backlog",
        detail: "description",
      },
      {
        id: "live",
        name: "Ship the preview",
        url: "https://app.clickup.com/t/live",
        column: "doing",
        detail:
          "plan. Now implement. Run develop. https://github.com/acme/repo/pull/7",
      },
      {
        id: "old",
        name: "old",
        url: "https://app.clickup.com/t/old",
        column: "done",
        detail: "plan. Run develop. https://github.com/acme/repo/pull/3",
      },
    ],
  });
});

it("moves the active task to waiting or done and skips a status gap when status is set", () => {
  const waiting = planIntakeBoard({
    tag: "karigar",
    intakeStatus: "Ready",
    tasks: [
      task("held", { status: "Ready" }),
      task("soon", { status: "Open", updatedAt: "2026-12-21T00:00:00.000Z" }),
      task("zeta", { status: "Open", updatedAt: "2026-12-20T00:00:00.000Z" }),
    ],
    activeTaskId: "held",
    develop: { status: "waiting_human", runId: "develop" },
    archived: [],
  });
  expect(
    waiting.cards.map((card) => [card.id, card.column, card.detail]),
  ).toEqual([
    ["soon", "backlog", "status"],
    ["zeta", "backlog", "status"],
    ["held", "waiting", "Run develop."],
  ]);
  const blocked = planIntakeBoard({
    tag: "karigar",
    tasks: [task("held")],
    activeTaskId: "held",
    develop: { status: "blocked", stageId: "review" },
    archived: [],
  });
  expect(blocked.cards[0]).toMatchObject({
    column: "waiting",
    detail: "Now review.",
  });
  const finished = planIntakeBoard({
    tag: "karigar",
    tasks: [task("held", { name: "Held" })],
    activeTaskId: "held",
    develop: { status: "completed" },
    archived: [{ taskId: "held", completed: [] }],
  });
  expect(finished.cards).toEqual([
    {
      id: "held",
      name: "Held",
      url: "https://app.clickup.com/t/held",
      column: "done",
      detail: "",
    },
  ]);
  const idle = planIntakeBoard({
    tag: "karigar",
    tasks: [task("held")],
    activeTaskId: "held",
    develop: { status: "idle" },
    archived: [],
  });
  expect(idle.cards[0]?.column).toBe("backlog");
  expect(idle.cards[0]?.detail).toBe("");
  const finishedLive = planIntakeBoard({
    tag: "karigar",
    tasks: [task("held")],
    activeTaskId: "held",
    develop: { status: "completed", completed: ["plan"] },
    archived: [],
  });
  expect(finishedLive.cards[0]).toMatchObject({
    column: "done",
    detail: "plan.",
  });
  const untagged = planIntakeBoard({
    tag: "karigar",
    tasks: [task("held", { tags: [] })],
    activeTaskId: "held",
    develop: { status: "running", runId: "develop" },
    archived: [],
  });
  expect(untagged.cards).toHaveLength(1);
  expect(untagged.cards[0]?.column).toBe("doing");
});

it("breaks a sort tie when two rows share an id", () => {
  const older = task("older", { updatedAt: "2026-12-21T00:00:00.000Z" });
  const newer = task("newer", { updatedAt: "2026-12-23T00:00:00.000Z" });
  const alpha = task("a");
  const beta = task("b");
  expect(compareIntakeTasks(older, newer)).toBe(-1);
  expect(compareIntakeTasks(newer, older)).toBe(1);
  expect(compareIntakeTasks(alpha, beta)).toBe(-1);
  expect(compareIntakeTasks(beta, alpha)).toBe(1);
  expect(compareIntakeTasks(alpha, task("a"))).toBe(0);
  const planned = tick([task("same"), task("same")], "idle");
  expect(planned.state.activeTaskId).toBe("same");
});
