import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createLocalBroker } from "@karigar/integration-local";
import { createMockRuntime } from "@karigar/runtime-mock";
import { runLocalDemo } from "@karigar/worker";
import { doctorJson, type ProbeResult } from "./doctor.ts";
import { initProject } from "./init.ts";
import { runMockWorkflow } from "./mock-workflow.ts";

function commandExists(command: string): boolean {
  const result = spawnSync("command", ["-v", command], { encoding: "utf8" });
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

export function defaultProbes(exists: (command: string) => boolean = commandExists): ProbeResult[] {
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
    probe("cursor", "cursor-agent", exists, false, "capability", "cursor agent cli"),
    probe("claude-code", "claude", exists, false, "capability", "claude code cli"),
  ];
}

export function run(argv: string[], directory = process.cwd()): { exitCode: number; stdout: string } {
  const [command, ...rest] = argv;
  if (command === "doctor") {
    const secrets = Object.values(process.env).filter((value): value is string => typeof value === "string");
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
    const runtime = createMockRuntime();
    const broker = createLocalBroker();
    const demo = runLocalDemo({ runtime, broker, gate: { summary: "pass", exitCode: 1 } });
    const status = {
      state: demo.questions.length > 0 ? "waiting_human" : "completed",
      decisionId: demo.questions[0] ?? null,
      question:
        demo.questions.length > 0
          ? "Medium confidence. Confirm the implementation choice before continuing."
          : null,
      gate: demo.gate,
      pullRequestId: demo.pullRequest.id,
      merged: demo.merged,
      pullRequestCount: broker.list().length,
    };
    const file = path.join(directory, ".karigar-local", "status.json");
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(status));
    return { exitCode: 0, stdout: JSON.stringify(status) };
  }
  if (command === "status") {
    const file = path.join(directory, ".karigar-local", "status.json");
    try {
      return { exitCode: 0, stdout: readFileSync(file, "utf8") };
    } catch {
      return { exitCode: 1, stdout: "validation: no run\n" };
    }
  }
  return { exitCode: 1, stdout: "validation: unknown command\n" };
}

const executedDirectly = process.argv[1]?.includes("main.ts");
if (executedDirectly) {
  const result = run(process.argv.slice(2));
  process.stdout.write(result.stdout.endsWith("\n") ? result.stdout : `${result.stdout}\n`);
  process.exitCode = result.exitCode;
}
