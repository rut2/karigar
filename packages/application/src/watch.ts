import {
  intakeCommentKey,
  type ClickUpWatchConfig,
  type IntakeCommentResult,
  type IntakeListResult,
  type IntakeTask,
  type IntakeWatchState,
} from "@karigar/contracts";
import {
  planIntakeTick,
  type DevelopView,
  type IntakeEffect,
} from "@karigar/core";

export type IntakeBroker = {
  listOpen(listId: string): Promise<IntakeListResult>;
  comment(
    key: string,
    body: { taskId: string; text: string },
  ): Promise<IntakeCommentResult>;
};

export type WatchIntakeResult = {
  outcome: "succeeded" | "unauthorized" | "unknown" | "webhook";
  state: IntakeWatchState;
  effects: IntakeEffect[];
  perform: IntakeEffect[];
  tasks: IntakeTask[];
};

function foldComment(
  state: IntakeWatchState,
  effect: Extract<IntakeEffect, { type: "comment" }>,
  posted: boolean,
): IntakeWatchState {
  const comment = posted ? "posted" : "unknown";
  const claims: IntakeWatchState["claims"] = {};
  for (const [id, claim] of Object.entries(state.claims)) {
    claims[id] =
      intakeCommentKey(id, claim.marker) === effect.key
        ? { marker: claim.marker, comment }
        : claim;
  }
  return {
    ...state,
    claims,
    comments: { ...state.comments, [effect.key]: comment },
  };
}

export async function watchIntake(input: {
  config: ClickUpWatchConfig;
  state: IntakeWatchState;
  develop: DevelopView;
  broker: IntakeBroker;
  dryRun?: boolean;
  persist: (state: IntakeWatchState) => void;
}): Promise<WatchIntakeResult> {
  if (input.config.syncMode === "webhook") {
    return {
      outcome: "webhook",
      state: input.state,
      effects: [],
      perform: [],
      tasks: [],
    };
  }
  const listed = await input.broker.listOpen(input.config.listId);
  if (listed.outcome !== "succeeded") {
    return {
      outcome: listed.outcome,
      state: input.state,
      effects: [],
      perform: [],
      tasks: [],
    };
  }
  const planned = planIntakeTick({
    state: input.state,
    tasks: listed.tasks,
    develop: input.develop,
    intakeStatus: input.config.intakeStatus,
    intakeTag: input.config.intakeTag,
  });
  if (input.dryRun) {
    return {
      outcome: "succeeded",
      state: input.state,
      effects: planned.effects,
      perform: [],
      tasks: listed.tasks,
    };
  }
  let state = planned.state;
  input.persist(state);
  for (const effect of planned.effects) {
    if (effect.type !== "comment") continue;
    const result = await input.broker.comment(effect.key, {
      taskId: effect.taskId,
      text: effect.text,
    });
    state = foldComment(state, effect, result.outcome === "succeeded");
  }
  input.persist(state);
  const start = planned.effects.find(
    (effect) => effect.type === "startDevelop",
  );
  let perform = planned.effects.filter((effect) => effect.type !== "comment");
  if (start && state.claims[start.taskId].comment !== "posted") perform = [];
  return {
    outcome: "succeeded",
    state,
    effects: planned.effects,
    perform,
    tasks: listed.tasks,
  };
}
