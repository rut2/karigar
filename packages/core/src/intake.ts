import {
  intakeCommentKey,
  type IntakeTask,
  type IntakeWatchState,
} from "@karigar/contracts";

export const INTAKE_COMMENT_CAP = 5;

export type DevelopView = {
  status: "idle" | "running" | "waiting_human" | "blocked" | "completed";
  runId?: string;
  pullRequestUrl?: string;
  completed?: string[];
  stageId?: string | null;
};

export type ArchivedIntake = {
  taskId: string;
  completed?: string[];
  stageId?: string | null;
  runId?: string;
  pullRequestUrl?: string;
};

export type IntakeBoardColumn = "backlog" | "doing" | "waiting" | "done";

export type IntakeBoardCard = {
  id: string;
  name: string;
  url: string;
  column: IntakeBoardColumn;
  detail: string;
};

export type IntakeBoard = {
  tag: string;
  cards: IntakeBoardCard[];
};

export type IntakeEffect =
  | { type: "comment"; key: string; taskId: string; text: string }
  | { type: "archiveDevelop"; previousTaskId: string }
  | { type: "bindRequirement"; taskId: string; text: string }
  | { type: "startDevelop"; taskId: string };

export function emptyIntakeWatch(): IntakeWatchState {
  return { claims: {}, comments: {}, activeTaskId: null };
}

function gaps(
  task: IntakeTask,
  intakeStatus: string | undefined,
  intakeTag: string,
): string[] {
  const found: string[] = [];
  if (intakeStatus !== undefined && task.status !== intakeStatus)
    found.push("status");
  if (!task.tags.includes(intakeTag)) found.push("tag");
  if (task.description.trim() === "") found.push("description");
  return found;
}

function disposition(
  task: IntakeTask,
  intakeStatus: string | undefined,
  intakeTag: string,
): "ignore" | "start" | "wait" {
  if (task.status.toLowerCase() === "closed") return "ignore";
  if (gaps(task, intakeStatus, intakeTag).length === 0) return "start";
  return "wait";
}

function requirementText(task: IntakeTask): string {
  return `# ${task.name}\n\nSource: ClickUp ${task.id}\nURL: ${task.url}\n\n${task.description}\n`;
}

export function compareIntakeTasks(
  left: IntakeTask,
  right: IntakeTask,
): number {
  if (left.updatedAt < right.updatedAt) return -1;
  if (left.updatedAt > right.updatedAt) return 1;
  if (left.id < right.id) return -1;
  if (left.id > right.id) return 1;
  return 0;
}

function copyState(state: IntakeWatchState): IntakeWatchState {
  return {
    claims: Object.fromEntries(
      Object.entries(state.claims).map(([id, claim]) => [id, { ...claim }]),
    ),
    comments: { ...state.comments },
    activeTaskId: state.activeTaskId,
  };
}

export function planIntakeTick(input: {
  state: IntakeWatchState;
  tasks: IntakeTask[];
  develop: DevelopView;
  intakeStatus?: string;
  intakeTag: string;
}): { state: IntakeWatchState; effects: IntakeEffect[] } {
  const state = copyState(input.state);
  const effects: IntakeEffect[] = [];
  const ordered = [...input.tasks].sort(compareIntakeTasks);
  const queueComment = (
    taskId: string,
    marker: string,
    text: string,
  ): boolean => {
    const key = intakeCommentKey(taskId, marker);
    if (state.comments[key] === "posted") return false;
    if (
      effects.filter((effect) => effect.type === "comment").length >=
      INTAKE_COMMENT_CAP
    )
      return false;
    effects.push({ type: "comment", key, taskId, text });
    if (state.comments[key] !== "unknown") state.comments[key] = "unknown";
    return true;
  };
  const held =
    input.develop.status === "running" ||
    input.develop.status === "waiting_human" ||
    input.develop.status === "blocked";
  const eligible = ordered.filter(
    (task) =>
      disposition(task, input.intakeStatus, input.intakeTag) === "start",
  );
  let chosen: IntakeTask | undefined;
  if (!held) {
    if (input.state.activeTaskId && input.develop.status !== "completed") {
      chosen = eligible.find((task) => task.id === input.state.activeTaskId);
    } else {
      chosen = eligible.find((task) => task.id !== input.state.activeTaskId);
    }
  }
  if (chosen) {
    const marker = "start";
    const key = intakeCommentKey(chosen.id, marker);
    const alreadyPosted = state.comments[key] === "posted";
    queueComment(chosen.id, marker, `karigar-run ${chosen.id}`);
    const previous = state.activeTaskId;
    if (input.develop.status === "completed" && previous) {
      effects.push({ type: "archiveDevelop", previousTaskId: previous });
    }
    if (!alreadyPosted) {
      effects.push({
        type: "bindRequirement",
        taskId: chosen.id,
        text: requirementText(chosen),
      });
    }
    effects.push({ type: "startDevelop", taskId: chosen.id });
    state.activeTaskId = chosen.id;
    state.claims[chosen.id] = {
      marker,
      comment: state.comments[key] === "posted" ? "posted" : "unknown",
    };
  }
  if (
    input.state.activeTaskId &&
    input.develop.pullRequestUrl &&
    input.develop.runId
  ) {
    queueComment(
      input.state.activeTaskId,
      `report:${input.develop.pullRequestUrl}`,
      `karigar-report ${input.develop.runId} ${input.develop.pullRequestUrl}`,
    );
  }
  for (const task of ordered) {
    if (disposition(task, input.intakeStatus, input.intakeTag) !== "wait")
      continue;
    const missing = gaps(task, input.intakeStatus, input.intakeTag);
    queueComment(
      task.id,
      `wait:${missing.join(",")}`,
      `karigar-readiness ${missing.join(" ")}`,
    );
  }
  return { state, effects };
}

const BOARD_ORDER: Record<IntakeBoardColumn, number> = {
  backlog: 0,
  doing: 1,
  waiting: 2,
  done: 3,
};

function stageSentence(run: {
  completed?: string[];
  stageId?: string | null;
  runId?: string;
  pullRequestUrl?: string;
}): string {
  const parts: string[] = [];
  if (run.completed && run.completed.length > 0)
    parts.push(`${run.completed.join(", ")}.`);
  if (run.stageId) parts.push(`Now ${run.stageId}.`);
  if (run.runId) parts.push(`Run ${run.runId}.`);
  if (run.pullRequestUrl) parts.push(run.pullRequestUrl);
  return parts.join(" ");
}

function boardColumn(
  taskId: string,
  activeTaskId: string | null,
  archived: boolean,
  status: DevelopView["status"],
): IntakeBoardColumn {
  if (archived) return "done";
  if (taskId === activeTaskId) {
    if (status === "waiting_human" || status === "blocked") return "waiting";
    if (status === "completed") return "done";
    if (status === "running") return "doing";
  }
  return "backlog";
}

export function planIntakeBoard(input: {
  tag: string;
  intakeStatus?: string;
  tasks: IntakeTask[];
  activeTaskId: string | null;
  develop: DevelopView;
  archived: ArchivedIntake[];
}): IntakeBoard {
  const archivedById = new Map(
    input.archived.map((item) => [item.taskId, item]),
  );
  const seen = new Set<string>();
  const cards: IntakeBoardCard[] = [];
  for (const task of input.tasks) {
    const archived = archivedById.get(task.id);
    const open = task.status.toLowerCase() !== "closed";
    const tagged = task.tags.includes(input.tag);
    if (!archived && (!open || (task.id !== input.activeTaskId && !tagged)))
      continue;
    seen.add(task.id);
    const column = boardColumn(
      task.id,
      input.activeTaskId,
      Boolean(archived),
      input.develop.status,
    );
    cards.push({
      id: task.id,
      name: task.name,
      url: task.url,
      column,
      detail:
        column === "backlog"
          ? gaps(task, input.intakeStatus, input.tag).join(" ")
          : stageSentence(archived ?? input.develop),
    });
  }
  for (const item of input.archived) {
    if (seen.has(item.taskId)) continue;
    cards.push({
      id: item.taskId,
      name: item.taskId,
      url: `https://app.clickup.com/t/${item.taskId}`,
      column: "done",
      detail: stageSentence(item),
    });
  }
  cards.sort(
    (left, right) =>
      BOARD_ORDER[left.column] - BOARD_ORDER[right.column] ||
      left.id.localeCompare(right.id),
  );
  return { tag: input.tag, cards };
}
