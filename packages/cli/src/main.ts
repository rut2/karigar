import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import {
  createLocalBroker,
  publishGitHubFixturePullRequest,
} from "@karigar/integration-local";
import { createMockRuntime } from "@karigar/runtime-mock";
import { runLocalDemo } from "@karigar/worker";
import { doctorJson, type ProbeResult } from "./doctor.ts";
import { fixtureFile } from "./fixtures.ts";
import { initProject } from "./init.ts";
import { onboardCommand } from "./onboard.ts";
import {
  attendanceCommand,
  confirmCommand,
  deployCommand,
  pinCommand,
  intakeCommand,
  pluginAddCommand,
  pluginTestCommand,
  productionCommand,
  releaseCommand,
  rollbackCommand,
  sprintCommand,
} from "./later.ts";
import {
  answerStatus,
  buildStatus,
  evidenceStatus,
  graphStatus,
  loadStatus,
  pauseStatus,
  resumeStatus,
  retryStatus,
  saveStatus,
  statusFile,
} from "./m1-status.ts";
import { answerDevelop, developProject, loadDevelop } from "./develop.ts";
import { runMockWorkflow } from "./mock-workflow.ts";
import { runClickUp, type ClickUpDeps } from "./watch.ts";
import { launchBoard } from "./board-launch.ts";
import { askLine, openSession, preloadSessionTickets, type SessionHostOptions } from "./session-host.ts";

function commandExists(command: string): boolean {
  const result = spawnSync("sh", ["-c", 'command -v "$1"', "sh", command], {
    encoding: "utf8",
  });
  return result.status === 0;
}

function probe(
  id: string,
  command: string,
  exists: (command: string) => boolean,
  required: boolean,
  failureClass: ProbeResult["failureClass"],
  label: string,
): ProbeResult {
  const ok = exists(command);
  return {
    id,
    ok,
    required,
    failureClass,
    message: ok ? `${label} is installed` : `${label} is not installed`,
  };
}

export function defaultProbes(
  exists: (command: string) => boolean = commandExists,
): ProbeResult[] {
  return [
    probe("node", "node", exists, true, "installation", "node"),
    probe("git", "git", exists, true, "installation", "git"),
    {
      id: "mock",
      ok: true,
      required: true,
      failureClass: "capability",
      message: "mock runtime is available",
    },
    probe("codex", "codex", exists, false, "capability", "codex cli"),
    probe(
      "cursor",
      "cursor-agent",
      exists,
      false,
      "capability",
      "cursor agent cli",
    ),
    probe(
      "claude-code",
      "claude",
      exists,
      false,
      "capability",
      "claude code cli",
    ),
  ];
}

export function run(
  argv: string[],
  directory = process.cwd(),
  options?: SessionHostOptions,
): { exitCode: number; stdout: string } {
  if (argv.length === 0) {
    return openSession(directory, {
      ...options,
      probes: options?.probes ?? defaultProbes().map((probe) => ({ id: probe.id, ok: probe.ok })),
    });
  }
  const [command, ...rest] = argv;
  if (command === "doctor") {
    const secrets = Object.values(process.env).filter(
      (value): value is string => typeof value === "string",
    );
    const probes = defaultProbes();
    const report = JSON.parse(doctorJson(probes, secrets)) as { ok: boolean };
    return { exitCode: report.ok ? 0 : 1, stdout: doctorJson(probes, secrets) };
  }
  if (command === "init") {
    const dirFlag = rest.indexOf("--dir");
    const target = dirFlag >= 0 ? rest[dirFlag + 1] : directory;
    if (!target) return { exitCode: 1, stdout: "validation: missing --dir\n" };
    const result = initProject(target);
    return { exitCode: 0, stdout: JSON.stringify(result) };
  }
  if (command === "mock-run") {
    return { exitCode: 0, stdout: JSON.stringify(runMockWorkflow()) };
  }
  if (command === "run") {
    const existing = loadStatus(directory);
    if (existing) return { exitCode: 0, stdout: JSON.stringify(existing) };
    const runtime = createMockRuntime();
    const workspace = path.join(directory, ".karigar-local");
    const broker = createLocalBroker(workspace);
    const fixtureDir = fixtureFile("FX-R1-FAILING-TEST");
    const demo = runLocalDemo({
      runtime,
      broker,
      gate: { summary: "pass", exitCode: 1 },
      workspace,
      fixtureDir,
      pullRequestKey: "m1-goal",
    });
    const githubRepo = process.env.KARIGAR_GITHUB_REPO;
    let published: { url: string; id: string } | undefined;
    if (githubRepo && demo.baseSha && demo.candidateSha) {
      const result = publishGitHubFixturePullRequest({
        fixtureRepo: path.join(workspace, "repo"),
        baseSha: demo.baseSha,
        headSha: demo.candidateSha,
        githubRepo,
        requirementId: demo.requirementIds?.[0] ?? "R1",
      });
      published = { url: result.url, id: result.id };
    }
    const status = buildStatus(demo, published);
    mkdirSync(path.dirname(statusFile(directory)), { recursive: true });
    saveStatus(directory, status);
    return { exitCode: 0, stdout: JSON.stringify(status) };
  }
  if (command === "status") {
    const current = loadStatus(directory);
    if (!current) return missingRun(rest);
    return { exitCode: 0, stdout: JSON.stringify(current) };
  }
  if (command === "develop") {
    const interactive = Boolean(process.stdin.isTTY) && !rest.includes("--json");
    return developProject(directory, {
      interactive,
      ask: interactive ? askLine : undefined,
    });
  }
  if (command === "answer") {
    const decision = flag(rest, "--decision");
    const develop = loadDevelop(directory);
    if (develop?.state === "waiting_human" && develop.decisionId === decision) {
      return answerDevelop(directory, decision, flag(rest, "--revision"));
    }
    const current = loadStatus(directory);
    if (!current) return missingRun(rest);
    const result = answerStatus(
      current,
      flag(rest, "--decision"),
      flag(rest, "--revision"),
    );
    if (result.exitCode === 0) saveStatus(directory, result.status);
    return { exitCode: result.exitCode, stdout: result.stdout };
  }
  if (command === "pause") {
    const current = loadStatus(directory);
    if (!current) return missingRun(rest);
    const result = pauseStatus(current);
    if (result.exitCode === 0) saveStatus(directory, result.status);
    return { exitCode: result.exitCode, stdout: result.stdout };
  }
  if (command === "resume") {
    const current = loadStatus(directory);
    if (!current) return missingRun(rest);
    const result = resumeStatus(current);
    if (result.exitCode === 0) saveStatus(directory, result.status);
    return { exitCode: result.exitCode, stdout: result.stdout };
  }
  if (command === "graph") {
    const current = loadStatus(directory);
    if (!current) return missingRun(rest);
    return { exitCode: 0, stdout: graphStatus(current) };
  }
  if (command === "evidence") {
    const current = loadStatus(directory);
    if (!current) return missingRun(rest);
    return {
      exitCode: 0,
      stdout: evidenceStatus(current, flag(rest, "--revision")),
    };
  }
  if (command === "retry") {
    const current = loadStatus(directory);
    if (!current) return missingRun(rest);
    const next = retryStatus(current);
    saveStatus(directory, next);
    return { exitCode: 0, stdout: JSON.stringify(next) };
  }
  if (command === "release")
    return releaseCommand(directory, flag(rest, "--candidate"));
  if (command === "intake") {
    return intakeCommand(directory, {
      intakeTaskId: flag(rest, "--intake-task"),
      executionTaskId: flag(rest, "--execution-task"),
      evidenceUrl: flag(rest, "--evidence"),
      currentHash: flag(rest, "--current"),
      staleHash: flag(rest, "--stale"),
    });
  }
  if (command === "sprint") return sprintCommand(directory);
  if (command === "pin") return pinCommand(directory, flag(rest, "--proposal"));
  if (command === "attendance") return attendanceCommand(directory, rest);
  if (command === "deploy")
    return deployCommand(directory, flag(rest, "--candidate"));
  if (command === "confirm") return confirmCommand(directory);
  if (command === "rollback") return rollbackCommand(directory);
  if (command === "production")
    return productionCommand(directory, flag(rest, "--candidate"));
  if (command === "plugin" && rest[0] === "test")
    return pluginTestCommand(directory);
  if (command === "plugin" && rest[0] === "add")
    return pluginAddCommand(directory, flag(rest, "--id"));
  if (command === "onboard") return onboardCommand(rest, directory);
  return { exitCode: 1, stdout: "validation: unknown command\n" };
}

function missingRun(args: string[]): { exitCode: number; stdout: string } {
  if (!process.stdin.isTTY || args.includes("--json")) {
    return { exitCode: 1, stdout: "validation: no run\n" };
  }
  return { exitCode: 1, stdout: "There is no run yet. Run karigar.\n" };
}

function flag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

export async function dispatch(
  argv: string[],
  directory = process.cwd(),
  deps?: ClickUpDeps,
): Promise<{ exitCode: number; stdout: string }> {
  if (argv.length === 0) {
    const tickets = await preloadSessionTickets(directory, deps?.fetch);
    const openBoard = process.stdin.isTTY ? (dir: string) => launchBoard(dir) : undefined;
    return run(argv, directory, { readTickets: () => tickets, openBoard });
  }
  if (argv[0] === "watch" || argv[0] === "integration")
    return runClickUp(argv, directory, deps);
  return run(argv, directory);
}

const entry = process.argv[1] ?? "";
const executedDirectly =
  entry.endsWith(`${path.sep}main.ts`) || entry.endsWith(`${path.sep}main.js`);
if (executedDirectly) {
  const argv = process.argv.slice(2);
  void dispatch(argv).then((result) => {
    if (argv.length > 0) {
      process.stdout.write(
        result.stdout.endsWith("\n") ? result.stdout : `${result.stdout}\n`,
      );
    }
    process.exitCode = result.exitCode;
  });
}
