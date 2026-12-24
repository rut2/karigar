import {
  readdirSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import {
  clickUpWatchConfigSchema,
  intakeWatchStateSchema,
  type ClickUpWatchConfig,
} from "@karigar/contracts";
import {
  emptyIntakeWatch,
  planIntakeBoard,
  type ArchivedIntake,
  type DevelopView,
  type IntakeEffect,
} from "@karigar/core";
import { watchIntake } from "@karigar/application";
import { createClickUpBroker } from "@karigar/integration-clickup";
import { developProject, loadDevelop } from "./develop.ts";
import { bindRequirement } from "./requirement.ts";
import { createEnvSecretBroker } from "./secrets.ts";

export type ClickUpDeps = {
  env?: NodeJS.ProcessEnv;
  fetch?: typeof fetch;
  develop?: (directory: string) => { exitCode: number; stdout: string };
  sleep?: (ms: number) => Promise<void>;
  write?: (text: string) => void;
  maxTicks?: number;
};

type CommandOutput = { exitCode: number; stdout: string };

function blocked(): CommandOutput {
  return { exitCode: 1, stdout: JSON.stringify({ outcome: "blocked" }) };
}

function parseFlatYaml(text: string): Record<string, string> {
  const record: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf(":");
    if (index <= 0) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    record[key] = value;
  }
  return record;
}

function readConfig(
  directory: string,
):
  | { ok: true; config: ClickUpWatchConfig }
  | { ok: false; output: CommandOutput } {
  const file = path.join(directory, ".karigar", "clickup.yaml");
  if (!existsSync(file)) return { ok: false, output: blocked() };
  const parsed = clickUpWatchConfigSchema.safeParse(
    parseFlatYaml(readFileSync(file, "utf8")),
  );
  if (!parsed.success) return { ok: false, output: blocked() };
  return { ok: true, config: parsed.data };
}

function watchFile(directory: string): string {
  return path.join(directory, ".karigar-local", "clickup-watch.json");
}

function loadWatch(directory: string) {
  const file = watchFile(directory);
  if (!existsSync(file)) return emptyIntakeWatch();
  try {
    const parsed = intakeWatchStateSchema.safeParse(
      JSON.parse(readFileSync(file, "utf8")),
    );
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

function developView(directory: string): DevelopView {
  const saved = loadDevelop(directory);
  if (!saved) return { status: "idle" };
  const status =
    saved.state === "completed" ||
    saved.state === "waiting_human" ||
    saved.state === "blocked"
      ? saved.state
      : "running";
  return {
    status,
    runId: saved.runId,
    pullRequestUrl: saved.pullRequestUrl || undefined,
    completed: saved.completed,
    stageId: saved.stageId ?? saved.pausedStage,
  };
}

function readArchived(directory: string): ArchivedIntake[] {
  const dir = path.join(directory, ".karigar-local", "runs");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    if (!name.endsWith(".json")) return [];
    try {
      const parsed = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as {
        completed?: unknown;
        stageId?: unknown;
        pausedStage?: unknown;
        runId?: unknown;
        pullRequestUrl?: unknown;
      };
      return [
        {
          taskId: name.slice(0, -".json".length),
          completed: Array.isArray(parsed.completed)
            ? parsed.completed.filter(
                (item): item is string => typeof item === "string",
              )
            : [],
          stageId:
            typeof parsed.stageId === "string"
              ? parsed.stageId
              : typeof parsed.pausedStage === "string"
                ? parsed.pausedStage
                : null,
          runId: typeof parsed.runId === "string" ? parsed.runId : undefined,
          pullRequestUrl:
            typeof parsed.pullRequestUrl === "string" && parsed.pullRequestUrl
              ? parsed.pullRequestUrl
              : undefined,
        },
      ];
    } catch {
      return [];
    }
  });
}

function writeIntakeBoard(
  directory: string,
  config: ClickUpWatchConfig,
  activeTaskId: string | null,
  tasks: Parameters<typeof planIntakeBoard>[0]["tasks"],
): void {
  const board = planIntakeBoard({
    tag: config.intakeTag,
    intakeStatus: config.intakeStatus,
    tasks,
    activeTaskId,
    develop: developView(directory),
    archived: readArchived(directory),
  });
  const dir = path.join(directory, ".karigar-local");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "intake-board.json"), JSON.stringify(board));
}

export function clickUpReady(
  directory: string,
  env: NodeJS.ProcessEnv,
): boolean {
  const config = readConfig(directory);
  if (!config.ok) return false;
  const secret = createEnvSecretBroker(env).resolve(config.config.tokenRef);
  return !("error" in secret);
}

function saveWatch(
  directory: string,
  state: ReturnType<typeof emptyIntakeWatch>,
): void {
  const dir = path.join(directory, ".karigar-local");
  mkdirSync(dir, { recursive: true });
  writeFileSync(watchFile(directory), JSON.stringify(state));
}

function performHostEffects(
  directory: string,
  effects: IntakeEffect[],
  develop: ClickUpDeps["develop"],
): void {
  for (const effect of effects) {
    if (effect.type === "archiveDevelop") {
      const from = path.join(directory, ".karigar-local", "develop.json");
      if (!existsSync(from)) continue;
      const dest = path.join(directory, ".karigar-local", "runs");
      mkdirSync(dest, { recursive: true });
      renameSync(from, path.join(dest, `${effect.previousTaskId}.json`));
    }
    if (effect.type === "bindRequirement")
      bindRequirement(directory, effect.text);
    if (effect.type === "startDevelop") (develop ?? developProject)(directory);
  }
}

function brokerFor(config: ClickUpWatchConfig, deps: ClickUpDeps) {
  const secret = createEnvSecretBroker(deps.env ?? process.env).resolve(
    config.tokenRef,
  );
  if ("error" in secret) return blocked();
  return createClickUpBroker({
    fetch: deps.fetch ?? fetch,
    token: secret.handle,
  });
}

async function connect(
  directory: string,
  deps: ClickUpDeps,
): Promise<CommandOutput> {
  const config = readConfig(directory);
  if (!config.ok) return config.output;
  const broker = brokerFor(config.config, deps);
  if ("exitCode" in broker) return broker;
  const listed = await broker.listOpen(config.config.listId);
  const dry = broker.dryRun({});
  if (listed.outcome !== "succeeded") return blocked();
  return {
    exitCode: 0,
    stdout: JSON.stringify({
      listId: config.config.listId,
      listName: listed.listName,
      statuses: listed.statuses,
      writes: dry.writes,
    }),
  };
}

async function watchOnce(
  directory: string,
  deps: ClickUpDeps,
  dryRun: boolean,
): Promise<CommandOutput> {
  const config = readConfig(directory);
  if (!config.ok) return config.output;
  const broker = brokerFor(config.config, deps);
  if ("exitCode" in broker) return broker;
  const state = loadWatch(directory);
  if (!state) return blocked();
  const result = await watchIntake({
    config: config.config,
    state,
    develop: developView(directory),
    broker,
    dryRun,
    persist: (next) => saveWatch(directory, next),
  });
  if (result.outcome === "unauthorized") return blocked();
  if (result.outcome !== "succeeded") {
    return { exitCode: 1, stdout: JSON.stringify({ outcome: result.outcome }) };
  }
  performHostEffects(directory, result.perform, deps.develop);
  if (!dryRun) {
    writeIntakeBoard(
      directory,
      config.config,
      result.state.activeTaskId,
      result.tasks,
    );
  }
  return {
    exitCode: 0,
    stdout: JSON.stringify({
      outcome: result.outcome,
      activeTaskId: result.state.activeTaskId,
      effects: result.effects.map((effect) => effect.type),
      perform: result.perform.map((effect) => effect.type),
    }),
  };
}

export async function runClickUp(
  argv: string[],
  directory: string,
  deps: ClickUpDeps = {},
): Promise<CommandOutput> {
  if (argv[0] === "integration") {
    if (
      argv[1] !== "connect" ||
      argv[2] !== "clickup" ||
      !argv.includes("--dry-run")
    ) {
      return { exitCode: 1, stdout: "validation: unknown command\n" };
    }
    return connect(directory, deps);
  }
  if (argv[0] !== "watch" || argv[1] !== "clickup") {
    return { exitCode: 1, stdout: "validation: unknown command\n" };
  }
  const once = argv.includes("--once");
  const dryRun = argv.includes("--dry-run");
  const sleep =
    deps.sleep ??
    ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const write =
    deps.write ??
    ((text: string) => {
      process.stdout.write(text.endsWith("\n") ? text : `${text}\n`);
    });
  const limit = deps.maxTicks ?? (once ? 1 : Number.POSITIVE_INFINITY);
  let tick = 0;
  let last: CommandOutput = {
    exitCode: 1,
    stdout: "validation: unknown command\n",
  };
  while (tick < limit) {
    tick += 1;
    last = await watchOnce(directory, deps, dryRun);
    if (once || tick >= limit) return last;
    write(last.stdout);
    await sleep(60_000);
  }
  return last;
}
