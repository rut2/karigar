import { expect, it } from "vitest";
import type {
  ClickUpWatchConfig,
  IntakeTask,
  IntakeWatchState,
} from "@karigar/contracts";
import { intakeCommentKey } from "@karigar/contracts";
import { emptyIntakeWatch } from "@karigar/core";
import { watchIntake, type IntakeBroker } from "./watch.ts";

const config: ClickUpWatchConfig = {
  workspaceId: "w1",
  listId: "l1",
  tokenRef: "env:CLICKUP_TOKEN",
  syncMode: "polling",
  intakeStatus: "Ready",
  intakeTag: "karigar",
};

function task(id = "t1"): IntakeTask {
  return {
    id,
    name: "Ship the preview",
    status: "Ready",
    tags: ["karigar"],
    description: "Acceptance criteria for the preview.",
    updatedAt: "2026-12-22T00:00:00.000Z",
    url: `https://app.clickup.com/t/${id}`,
  };
}

function fakeBroker(
  tasks: IntakeTask[],
  comment: IntakeBroker["comment"] = async () => ({ outcome: "succeeded" }),
): IntakeBroker & { listed: number; comments: string[] } {
  const broker = {
    listed: 0,
    comments: [] as string[],
    async listOpen() {
      broker.listed += 1;
      return {
        outcome: "succeeded" as const,
        tasks,
        listName: "Board",
        statuses: ["Ready", "Open"],
      };
    },
    async comment(key: string, body: { taskId: string; text: string }) {
      broker.comments.push(key);
      return comment(key, body);
    },
  };
  return broker;
}

it("rejects webhook mode before any list read", async () => {
  const broker = fakeBroker([task()]);
  const result = await watchIntake({
    config: { ...config, syncMode: "webhook" },
    state: emptyIntakeWatch(),
    develop: { status: "idle" },
    broker,
    persist: () => {
      throw new Error("persist");
    },
  });
  expect(result.outcome).toBe("webhook");
  expect(result.perform).toEqual([]);
  expect(broker.listed).toBe(0);
});

it("leaves state unchanged when the list is unauthorized or unknown", async () => {
  const state = emptyIntakeWatch();
  for (const outcome of ["unauthorized", "unknown"] as const) {
    let persisted = false;
    const result = await watchIntake({
      config,
      state,
      develop: { status: "idle" },
      broker: {
        async listOpen() {
          if (outcome === "unauthorized")
            return { outcome, error: "unauthorized" as const };
          return { outcome: "unknown" as const, error: "unknown" as const };
        },
        async comment() {
          return { outcome: "succeeded" };
        },
      },
      persist: () => {
        persisted = true;
      },
    });
    expect(result.outcome).toBe(outcome);
    expect(result.state).toBe(state);
    expect(persisted).toBe(false);
  }
});

it("returns planned effects on a dry run and performs none of them", async () => {
  const broker = fakeBroker([task()]);
  let persisted = false;
  const result = await watchIntake({
    config,
    state: emptyIntakeWatch(),
    develop: { status: "idle" },
    broker,
    dryRun: true,
    persist: () => {
      persisted = true;
    },
  });
  expect(broker.listed).toBe(1);
  expect(broker.comments).toEqual([]);
  expect(persisted).toBe(false);
  expect(result.outcome).toBe("succeeded");
  expect(result.state.activeTaskId).toBeNull();
  expect(result.perform).toEqual([]);
  expect(result.effects.some((effect) => effect.type === "startDevelop")).toBe(
    true,
  );
});

it("posts the claim before it performs develop", async () => {
  const seen: IntakeWatchState[] = [];
  const broker = fakeBroker([task()], async () => {
    expect(seen[0]?.claims.t1?.comment).toBe("unknown");
    return { outcome: "succeeded" };
  });
  const result = await watchIntake({
    config,
    state: emptyIntakeWatch(),
    develop: { status: "idle" },
    broker,
    persist: (state) => {
      seen.push(structuredClone(state));
    },
  });
  expect(broker.comments).toEqual([intakeCommentKey("t1", "start")]);
  expect(seen[1]?.claims.t1?.comment).toBe("posted");
  expect(result.perform.map((effect) => effect.type)).toEqual([
    "bindRequirement",
    "startDevelop",
  ]);
});

it("suppresses develop when the claim comment is unknown", async () => {
  const broker = fakeBroker([task()], async () => ({
    outcome: "unknown",
    error: "unknown",
  }));
  const result = await watchIntake({
    config,
    state: emptyIntakeWatch(),
    develop: { status: "idle" },
    broker,
    persist: () => undefined,
  });
  expect(result.state.claims.t1?.comment).toBe("unknown");
  expect(result.perform).toEqual([]);
  expect(result.effects.some((effect) => effect.type === "startDevelop")).toBe(
    true,
  );
});

it("resumes a posted claim without a second comment", async () => {
  const key = intakeCommentKey("t1", "start");
  const state: IntakeWatchState = {
    claims: { t1: { marker: "start", comment: "posted" } },
    comments: { [key]: "posted" },
    activeTaskId: "t1",
  };
  const broker = fakeBroker([task()]);
  const result = await watchIntake({
    config,
    state,
    develop: { status: "idle" },
    broker,
    persist: () => undefined,
  });
  expect(broker.comments).toEqual([]);
  expect(result.perform).toEqual([{ type: "startDevelop", taskId: "t1" }]);
});

it("records a readiness comment without starting develop", async () => {
  const waiting = task("open");
  waiting.status = "Open";
  waiting.tags = [];
  const state: IntakeWatchState = {
    claims: { t1: { marker: "start", comment: "posted" } },
    comments: { [intakeCommentKey("t1", "start")]: "posted" },
    activeTaskId: "t1",
  };
  const broker = fakeBroker([waiting]);
  const result = await watchIntake({
    config,
    state,
    develop: { status: "running" },
    broker,
    persist: () => undefined,
  });
  expect(broker.comments).toHaveLength(1);
  expect(result.state.comments[broker.comments[0] ?? ""]).toBe("posted");
  expect(result.state.claims.t1?.comment).toBe("posted");
  expect(result.perform).toEqual([]);
});
