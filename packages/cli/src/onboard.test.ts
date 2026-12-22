import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { nextOnboardingStep } from "./index.ts";
import { run } from "./main.ts";
import {
  onboardCommand,
  redactRemote,
  type OnboardFacts,
  type OnboardIO,
} from "./onboard.ts";

const directories: string[] = [];

function workspace(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-onboard-"));
  directories.push(directory);
  return directory;
}

function facts(overrides: Partial<OnboardFacts> = {}): OnboardFacts {
  return {
    node: true,
    git: true,
    gitRepo: true,
    origin: "https://github.com/acme/app.git",
    cursorAgent: true,
    pack: true,
    requirement: false,
    clickup: "skipped",
    github: "skipped",
    ...overrides,
  };
}

function script(answers: readonly string[]): (prompt: string) => string | null {
  const queue = [...answers];
  return () => {
    const next = queue.shift();
    return next === undefined ? null : next;
  };
}

function io(overrides: Partial<OnboardIO> = {}): OnboardIO {
  return {
    commandExists: () => true,
    inspectGit: () => ({
      repo: true,
      origin: "https://github.com/acme/app.git",
    }),
    env: {},
    ...overrides,
  };
}

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe("onboarding steps", () => {
  it("tells you to install Node when node is missing", () => {
    const step = nextOnboardingStep(facts({ node: false }));
    expect(step.step).toBe("setup");
    expect(step.ready).toBe(false);
    expect(step.failureClass).toBe("installation");
    expect(step.next).toBe("Install Node, then run karigar onboard again.");
  });

  it("tells you to add origin when the remote is missing", () => {
    const step = nextOnboardingStep(facts({ origin: null }));
    expect(step.next).toBe(
      "Add an origin remote, then run karigar onboard again.",
    );
    expect(step.failureClass).toBe("capability");
  });

  it("tells you to install the Cursor Agent CLI when it is missing", () => {
    const step = nextOnboardingStep(facts({ cursorAgent: false }));
    expect(step.next).toBe(
      "Install the Cursor Agent CLI, then run karigar onboard again.",
    );
    expect(step.failureClass).toBe("capability");
  });

  it("tells you to connect or skip ClickUp when it is unchosen", () => {
    const step = nextOnboardingStep(facts({ clickup: "missing" }));
    expect(step.next).toBe(
      "Run karigar onboard in a terminal to connect or skip ClickUp.",
    );
    expect(step.next).not.toContain("--skip-github");
    expect(step.failureClass).toBe("auth");
  });

  it("prints a remote without userinfo", () => {
    const raw = "https://user:super-secret-value-123@github.com/acme/app.git";
    expect(redactRemote(raw)).toBe("https://github.com/acme/app.git");
    const step = nextOnboardingStep(facts({ origin: raw }));
    const printed = JSON.stringify(step);
    expect(printed).not.toContain("super-secret-value-123");
    expect(printed).toContain("https://github.com/acme/app.git");
  });

  it("points at the requirement file when setup is complete", () => {
    const step = nextOnboardingStep(facts());
    expect(step.step).toBe("requirement");
    expect(step.ready).toBe(true);
    expect(step.next).toBe(
      "Write .karigar/requirement.md, then run karigar develop.",
    );
  });

  it("points at develop when the requirement file exists", () => {
    const step = nextOnboardingStep(facts({ requirement: true }));
    expect(step.step).toBe("develop");
    expect(step.next).toBe("Run karigar develop.");
  });
});

describe("onboard command", () => {
  it("prints a remote without userinfo and writes nothing", () => {
    const directory = workspace();
    const result = onboardCommand(
      [],
      directory,
      io({
        inspectGit: () => ({
          repo: true,
          origin: "https://user:super-secret-value-123@github.com/acme/app.git",
        }),
      }),
    );
    expect(result.stdout).not.toContain("super-secret-value-123");
    expect(result.stdout).toContain("https://github.com/acme/app.git");
    expect(readdirSync(directory)).toEqual([]);
  });

  it("leaves the directory empty on dry-run", () => {
    const directory = workspace();
    const result = onboardCommand(
      ["setup", "--dry-run", "--skip-clickup", "--skip-github"],
      directory,
      io(),
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Dry run. Nothing was written.");
    expect(readdirSync(directory)).toEqual([]);
  });

  it("writes the pack and the connection record once", () => {
    const directory = workspace();
    const connected = io({ env: { CLICKUP_TOKEN: "super-secret-value-123" } });
    const args = [
      "setup",
      "--clickup-env",
      "CLICKUP_TOKEN",
      "--github-repo",
      "acme/app",
    ];
    const first = onboardCommand(args, directory, connected);
    expect(first.exitCode).toBe(0);
    expect(first.stdout).toContain("CLICKUP_TOKEN");
    expect(first.stdout).toContain("acme/app");
    expect(first.stdout).not.toContain("super-secret-value-123");
    const pack = path.join(directory, ".karigar", "pack.yaml");
    const recordPath = path.join(
      directory,
      ".karigar-local",
      "onboarding.json",
    );
    const record = readFileSync(recordPath, "utf8");
    expect(record).toContain("CLICKUP_TOKEN");
    expect(record).toContain("acme/app");
    expect(record).not.toContain("super-secret-value-123");
    writeFileSync(pack, "custom pack\n");
    const second = onboardCommand(args, directory, connected);
    expect(second.exitCode).toBe(0);
    expect(readFileSync(pack, "utf8")).toBe("custom pack\n");
  });

  it("refuses to write when connect and skip are both set", () => {
    const directory = workspace();
    const result = onboardCommand(
      [
        "setup",
        "--skip-clickup",
        "--clickup-env",
        "CLICKUP_TOKEN",
        "--skip-github",
      ],
      directory,
      io({ env: { CLICKUP_TOKEN: "super-secret-value-123" } }),
    );
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("validation:");
    expect(readdirSync(directory)).toEqual([]);
  });

  it("registers onboard on the cli and writes nothing while reading", () => {
    const directory = workspace();
    const result = run(["onboard", "--json"], directory);
    const report = JSON.parse(result.stdout) as { step: string };
    expect(result.exitCode).toBe(1);
    expect(report.step).toBe("setup");
    expect(readdirSync(directory)).toEqual([]);
  });

  it("saves skip answers from the terminal without flags", () => {
    const directory = workspace();
    const result = onboardCommand(
      [],
      directory,
      io({
        interactive: true,
        ask: script(["skip", "skip"]),
      }),
    );
    expect(result.exitCode).toBe(0);
    const record = readFileSync(
      path.join(directory, ".karigar-local", "onboarding.json"),
      "utf8",
    );
    expect(record).toContain("skipped");
    expect(existsSync(path.join(directory, ".karigar", "pack.yaml"))).toBe(
      true,
    );
  });

  it("stores the ClickUp env name from the terminal and not the token", () => {
    const directory = workspace();
    const result = onboardCommand(
      [],
      directory,
      io({
        interactive: true,
        env: { CLICKUP_TOKEN: "super-secret-value-123" },
        ask: script(["yes", "CLICKUP_TOKEN", "skip"]),
      }),
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("CLICKUP_TOKEN");
    expect(result.stdout).not.toContain("super-secret-value-123");
    const record = readFileSync(
      path.join(directory, ".karigar-local", "onboarding.json"),
      "utf8",
    );
    expect(record).toContain("CLICKUP_TOKEN");
    expect(record).not.toContain("super-secret-value-123");
  });

  it("asks during dry-run and writes nothing", () => {
    const directory = workspace();
    const gitCalls: string[][] = [];
    const result = onboardCommand(
      ["--dry-run"],
      directory,
      io({
        interactive: true,
        ask: script(["skip", "skip"]),
        runGit: (_directory, args) => {
          gitCalls.push([...args]);
          return { status: 0 };
        },
      }),
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Dry run. Nothing was written.");
    expect(gitCalls).toEqual([]);
    expect(readdirSync(directory)).toEqual([]);
  });

  it("does not ask when json is requested", () => {
    const directory = workspace();
    let calls = 0;
    const result = onboardCommand(
      ["--json"],
      directory,
      io({
        interactive: true,
        ask: () => {
          calls += 1;
          return "skip";
        },
      }),
    );
    expect(calls).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ step: "setup" });
    expect(readdirSync(directory)).toEqual([]);
  });

  it("does not ask when Node is missing", () => {
    const directory = workspace();
    let calls = 0;
    const result = onboardCommand(
      [],
      directory,
      io({
        interactive: true,
        commandExists: (name) => name !== "node",
        ask: () => {
          calls += 1;
          return "skip";
        },
      }),
    );
    expect(calls).toBe(0);
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("Install Node");
    expect(readdirSync(directory)).toEqual([]);
  });

  it("still reports a missing requirement when onboard was never run", () => {
    const directory = workspace();
    const result = run(["develop"], directory);
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("missing requirement");
    expect(result.stdout).toContain(".karigar/requirement.md");
  });
});
