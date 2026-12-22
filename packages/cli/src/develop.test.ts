import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { CursorOutcome, CursorTask } from "@karigar/runtime-cursor";
import { afterEach, describe, expect, it } from "vitest";
import { answerDevelop, developProject } from "./develop.ts";
import { pinCommand, productionCommand } from "./later.ts";
import { run } from "./main.ts";

const directories: string[] = [];

function workspace(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-develop-"));
  directories.push(directory);
  mkdirSync(path.join(directory, ".karigar"));
  return directory;
}

function requirement(
  directory: string,
  text = "# Live\n\nShip a small note. Do not merge.\n",
): void {
  writeFileSync(path.join(directory, ".karigar", "requirement.md"), text);
}

function runtime() {
  const calls: CursorTask[] = [];
  return {
    calls,
    execute(task: CursorTask): CursorOutcome {
      calls.push(task);
      return { outcome: "succeeded", confidence: "high" };
    },
    reconcile(): { outcome: "succeeded" } {
      return { outcome: "succeeded" };
    },
  };
}

const depsFor = (agent: {
  execute(task: CursorTask): CursorOutcome;
  reconcile(key: string): { outcome: "succeeded" | "failed" | "unknown" };
}) => ({
  runtime: agent,
  gate: () => ({ status: "pass" as const }),
  worktree: (directory: string) => directory,
  sha: () => "abc123",
});

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe("develop", () => {
  it("asks what to build on a terminal and then starts the roster", () => {
    const directory = workspace();
    const agent = runtime();
    const answers = ["Ship a small note.", "1"];
    const result = developProject(directory, {
      ...depsFor(agent),
      interactive: true,
      ask() {
        return answers.shift() ?? null;
      },
    });
    expect(result.exitCode).toBe(0);
    expect(readFileSync(path.join(directory, ".karigar", "requirement.md"), "utf8")).toBe(
      "Ship a small note.",
    );
    expect(agent.calls.length).toBeGreaterThan(0);
    expect(result.stdout).not.toContain("Create .karigar/requirement.md");
  });

  it("does not write a requirement when the person says no", () => {
    const directory = workspace();
    const agent = runtime();
    const result = developProject(directory, {
      ...depsFor(agent),
      interactive: true,
      ask: () => "3",
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Nothing was saved.");
    expect(agent.calls).toEqual([]);
  });

  it("asks a waiting question without a decision id", () => {
    const directory = workspace();
    requirement(directory);
    mkdirSync(path.join(directory, ".karigar-local"));
    writeFileSync(
      path.join(directory, ".karigar-local", "develop.json"),
      JSON.stringify({
        runId: "develop",
        state: "waiting_human",
        stageId: "research",
        decisionId: "DEC-research",
        question: "Confirm product-researcher before continuing.",
        completed: [],
        participants: [],
        candidateSha: "abc123",
        pullRequestId: "",
        pullRequestUrl: "",
        pullRequestCount: 0,
        gate: null,
        unknownStage: null,
        pausedStage: "research",
        answers: [],
      }),
    );
    const prompts: string[] = [];
    developProject(directory, {
      ...depsFor(runtime()),
      interactive: true,
      ask(text) {
        prompts.push(text);
        return prompts.length === 1 ? "Ship it" : null;
      },
    });
    expect(prompts[0]).toContain("Confirm product-researcher before continuing.");
    expect(prompts[0]).not.toContain("DEC-research");
    expect(prompts[0]).not.toContain("--decision");
  });

  it("does not start a run when the requirement file is missing", () => {
    const directory = workspace();
    const agent = runtime();
    const result = developProject(directory, depsFor(agent));
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("missing requirement");
    expect(result.stdout).toContain(".karigar/requirement.md");
    expect(agent.calls).toEqual([]);
  });

  it("runs each llm role once, keeps reviewers read-only, and reuses one pull request", () => {
    const directory = workspace();
    requirement(directory);
    const agent = runtime();
    const workflow = JSON.parse(
      readFileSync(
        path.resolve(import.meta.dirname, "../../workflows/feature.json"),
        "utf8",
      ),
    ) as { stages: Array<{ id: string; kind: string; role: string }> };
    const llm = workflow.stages.filter((stage) => stage.kind === "llm");
    const first = JSON.parse(
      developProject(directory, depsFor(agent)).stdout,
    ) as {
      state: string;
      decisionId: string;
      pullRequestCount: number;
      pullRequestId: string;
      gate: string;
    };
    expect(first.state).toBe("waiting_human");
    expect(first.decisionId).toBe("DEC-uat-decision");
    expect(first.pullRequestCount).toBe(1);
    expect(first.gate).toBe("pass");
    expect(agent.calls).toHaveLength(llm.length);
    expect(
      agent.calls.find((call) => call.role === "code-reviewer")?.readOnly,
    ).toBe(true);
    expect(
      agent.calls.find((call) => call.role === "arb-reviewer")?.readOnly,
    ).toBe(true);
    expect(
      agent.calls.find((call) => call.role === "srr-reviewer")?.readOnly,
    ).toBe(true);
    expect(
      agent.calls.find((call) => call.role === "software-engineer")?.readOnly,
    ).toBeFalsy();
    const again = JSON.parse(
      developProject(directory, depsFor(agent)).stdout,
    ) as {
      pullRequestCount: number;
      pullRequestId: string;
    };
    expect(again.pullRequestId).toBe(first.pullRequestId);
    expect(again.pullRequestCount).toBe(1);
    expect(agent.calls).toHaveLength(llm.length);
    expect(
      readdirSync(path.join(directory, ".karigar-local", "pull-requests")),
    ).toHaveLength(1);

    const stale = answerDevelop(directory, "DEC-uat-decision", "other");
    expect(stale.exitCode).toBe(2);
    const answered = run(
      ["answer", "--decision", "DEC-uat-decision", "--revision", "abc123"],
      directory,
    );
    expect(answered.exitCode).toBe(0);
    const done = JSON.parse(
      developProject(directory, depsFor(agent)).stdout,
    ) as {
      state: string;
      pullRequestCount: number;
      participants: string[];
    };
    expect(done.state).toBe("completed");
    expect(done.pullRequestCount).toBe(1);
    expect(agent.calls).toHaveLength(llm.length);
    const sprint = JSON.parse(
      readFileSync(
        path.join(directory, ".karigar-local", "sprint.json"),
        "utf8",
      ),
    ) as {
      activePin: string;
      ceremonies: Array<{
        type: string;
        facilitator: string;
        participantIds: string[];
        evidenceRefs: string[];
      }>;
    };
    expect(sprint.ceremonies).toHaveLength(6);
    expect(sprint.ceremonies.map((record) => record.type)).toEqual([
      "backlog-refinement",
      "release-planning",
      "sprint-planning",
      "daily-scrum",
      "sprint-review",
      "retrospective",
    ]);
    const daily = sprint.ceremonies.find(
      (record) => record.type === "daily-scrum",
    );
    expect(daily?.participantIds).toEqual([]);
    expect(daily?.evidenceRefs).toEqual([]);
    for (const record of sprint.ceremonies)
      expect(record.facilitator).toBe("delivery-manager");
    const review = sprint.ceremonies.find(
      (record) => record.type === "sprint-review",
    );
    expect(review?.participantIds).toContain("software-engineer");
    expect(review?.participantIds).toContain("code-reviewer");
    expect(review?.evidenceRefs).toEqual(["develop"]);
    const pinned = JSON.parse(pinCommand(directory, "agree").stdout) as {
      activePin: string;
      nextPin: string;
    };
    expect(pinned.activePin).toBe(sprint.activePin);
    expect(pinned.nextPin).toBe("next-sprint-only");
    const production = JSON.parse(
      productionCommand(directory, "abc123").stdout,
    ) as {
      allowProductionDeployment: boolean;
      error: string;
    };
    expect(production.allowProductionDeployment).toBe(false);
    expect(production.error).toBe("unauthorized");
  });

  it("stops on a failed command gate and does not ask the agent to pass it", () => {
    const directory = workspace();
    requirement(directory);
    const agent = runtime();
    const result = JSON.parse(
      developProject(directory, {
        ...depsFor(agent),
        gate: () => ({ status: "fail" }),
      }).stdout,
    ) as { state: string; gate: string; pullRequestId: string };
    expect(result.state).toBe("blocked");
    expect(result.gate).toBe("fail");
    expect(result.pullRequestId).toBe("");
    expect(agent.calls.some((call) => call.role === "qa-automation")).toBe(
      false,
    );
  });

  it("reconciles an unknown task before starting it again", () => {
    const directory = workspace();
    requirement(directory);
    const calls: string[] = [];
    let settled = false;
    const agent = {
      calls,
      execute(task: CursorTask): CursorOutcome {
        calls.push(task.id);
        return { outcome: "unknown" };
      },
      reconcile(): { outcome: "unknown" | "succeeded" } {
        return { outcome: settled ? "succeeded" : "unknown" };
      },
    };
    expect(
      JSON.parse(developProject(directory, depsFor(agent)).stdout).unknownStage,
    ).toBe("research");
    expect(
      JSON.parse(developProject(directory, depsFor(agent)).stdout).unknownStage,
    ).toBe("research");
    expect(calls).toEqual(["research"]);
    settled = true;
    const continued = JSON.parse(
      developProject(directory, depsFor(agent)).stdout,
    ) as {
      state: string;
      unknownStage: string;
    };
    expect(continued.state).toBe("running");
    expect(continued.unknownStage).not.toBe("research");
    expect(calls.filter((id) => id === "research")).toHaveLength(1);
  });
});
