import { spawnSync } from "node:child_process";
import { doctorJson, type ProbeResult } from "./doctor.ts";
import { initProject } from "./init.ts";
import { runMockWorkflow } from "./mock-workflow.ts";

function commandExists(command: string): boolean {
  const result = spawnSync("command", ["-v", command], { encoding: "utf8" });
  return result.status === 0;
}

export function defaultProbes(): ProbeResult[] {
  return [
    {
      id: "node",
      ok: commandExists("node"),
      required: true,
      failureClass: "installation",
      message: "node is required",
    },
    {
      id: "git",
      ok: commandExists("git"),
      required: true,
      failureClass: "installation",
      message: "git is required",
    },
    {
      id: "mock",
      ok: true,
      required: true,
      failureClass: "capability",
      message: "mock runtime is available",
    },
    {
      id: "codex",
      ok: commandExists("codex"),
      required: false,
      failureClass: "capability",
      message: "codex cli is not installed",
    },
    {
      id: "cursor",
      ok: commandExists("cursor-agent") || commandExists("agent"),
      required: false,
      failureClass: "capability",
      message: "cursor agent cli is not installed",
    },
    {
      id: "claude-code",
      ok: commandExists("claude"),
      required: false,
      failureClass: "capability",
      message: "claude code cli is not installed",
    },
  ];
}

export function run(argv: string[], directory = process.cwd()): { exitCode: number; stdout: string } {
  const [command, ...rest] = argv;
  if (command === "doctor") {
    const secrets = Object.values(process.env).filter((value): value is string => typeof value === "string");
    return { exitCode: 0, stdout: doctorJson(defaultProbes(), secrets) };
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
  return { exitCode: 1, stdout: "validation: unknown command\n" };
}

const executedDirectly = process.argv[1]?.includes("main.ts");
if (executedDirectly) {
  const result = run(process.argv.slice(2));
  process.stdout.write(result.stdout.endsWith("\n") ? result.stdout : `${result.stdout}\n`);
  process.exitCode = result.exitCode;
}
