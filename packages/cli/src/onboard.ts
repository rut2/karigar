import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import type { FailureClass } from "./doctor.ts";
import { initProject } from "./init.ts";
import { redact } from "./redact.ts";

const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;
const GITHUB_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export type ConnectorChoice = "missing" | "skipped" | "connected";

export type OnboardFacts = {
  node: boolean;
  git: boolean;
  gitRepo: boolean;
  origin: string | null;
  cursorAgent: boolean;
  pack: boolean;
  requirement: boolean;
  clickup: ConnectorChoice;
  clickupEnv?: string;
  github: ConnectorChoice;
  githubRepo?: string;
};

export type OnboardCheck = {
  id: "node" | "git" | "repo" | "runtime" | "clickup" | "github" | "pack";
  state: "ready" | "missing" | "skipped" | "connected";
  failureClass?: FailureClass;
  detail?: string;
};

export type OnboardReport = {
  step: "setup" | "requirement" | "develop";
  ready: boolean;
  failureClass?: FailureClass;
  checks: OnboardCheck[];
  next: string;
  dryRun?: boolean;
};

export type OnboardRecord = {
  schemaVersion: 1;
  clickup: { state: ConnectorChoice; env?: string };
  github: { state: ConnectorChoice; repo?: string };
};

export type OnboardIO = {
  commandExists: (command: string) => boolean;
  inspectGit: (directory: string) => { repo: boolean; origin: string | null };
  env: NodeJS.ProcessEnv;
  ask?: (prompt: string) => string | null;
  write?: (text: string) => void;
  runGit?: (directory: string, args: readonly string[]) => { status: number };
  interactive?: boolean;
};

type CommandOutput = { exitCode: number; stdout: string };

type Parsed =
  | { ok: false; stdout: string }
  | {
      ok: true;
      setup: boolean;
      json: boolean;
      dryRun: boolean;
      clickupEnv?: string;
      skipClickup: boolean;
      githubRepo?: string;
      skipGithub: boolean;
    };

function emptyRecord(): OnboardRecord {
  return {
    schemaVersion: 1,
    clickup: { state: "missing" },
    github: { state: "missing" },
  };
}

function recordFile(directory: string): string {
  return path.join(directory, ".karigar-local", "onboarding.json");
}

function asChoice(value: unknown): ConnectorChoice {
  if (value === "skipped" || value === "connected" || value === "missing")
    return value;
  return "missing";
}

export function redactRemote(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.username = "";
    parsed.password = "";
    return parsed.toString();
  } catch {
    return url;
  }
}

function checksFor(facts: OnboardFacts): OnboardCheck[] {
  const origin = facts.origin ? redactRemote(facts.origin) : null;
  const repo: OnboardCheck = !facts.gitRepo
    ? { id: "repo", state: "missing" }
    : origin
      ? { id: "repo", state: "connected", detail: origin }
      : { id: "repo", state: "missing", detail: "missing origin" };
  const clickup: OnboardCheck = { id: "clickup", state: facts.clickup };
  if (facts.clickup === "connected" && facts.clickupEnv)
    clickup.detail = facts.clickupEnv;
  const github: OnboardCheck = { id: "github", state: facts.github };
  if (facts.github === "connected" && facts.githubRepo)
    github.detail = facts.githubRepo;
  return [
    { id: "node", state: facts.node ? "ready" : "missing" },
    { id: "git", state: facts.git ? "ready" : "missing" },
    repo,
    { id: "runtime", state: facts.cursorAgent ? "ready" : "missing" },
    clickup,
    github,
    { id: "pack", state: facts.pack ? "ready" : "missing" },
  ];
}

function blocker(facts: OnboardFacts): {
  id: OnboardCheck["id"];
  message: string;
  failureClass?: FailureClass;
} | null {
  if (!facts.node) {
    return {
      id: "node",
      message: "Install Node, then run karigar onboard again.",
      failureClass: "installation",
    };
  }
  if (!facts.git) {
    return {
      id: "git",
      message: "Install git, then run karigar onboard again.",
      failureClass: "installation",
    };
  }
  if (!facts.gitRepo) {
    return {
      id: "repo",
      message:
        "This directory is not a git repository. Initialize it and add an origin remote, then run karigar onboard again.",
      failureClass: "capability",
    };
  }
  if (!facts.origin) {
    return {
      id: "repo",
      message: "Add an origin remote, then run karigar onboard again.",
      failureClass: "capability",
    };
  }
  if (!facts.cursorAgent) {
    return {
      id: "runtime",
      message: "Install the Cursor Agent CLI, then run karigar onboard again.",
      failureClass: "capability",
    };
  }
  const clickupOpen = facts.clickup === "missing";
  const githubOpen = facts.github === "missing";
  if (clickupOpen && githubOpen) {
    return {
      id: "clickup",
      failureClass: "auth",
      message:
        "Run karigar onboard in a terminal to connect or skip ClickUp and GitHub.",
    };
  }
  if (clickupOpen) {
    return {
      id: "clickup",
      failureClass: "auth",
      message: "Run karigar onboard in a terminal to connect or skip ClickUp.",
    };
  }
  if (githubOpen) {
    return {
      id: "github",
      failureClass: "auth",
      message: "Run karigar onboard in a terminal to connect or skip GitHub.",
    };
  }
  if (!facts.pack) return { id: "pack", message: "Run karigar onboard setup." };
  return null;
}

export function nextOnboardingStep(facts: OnboardFacts): OnboardReport {
  const blocked = blocker(facts);
  const checks = checksFor(facts);
  if (blocked?.failureClass) {
    const check = checks.find((item) => item.id === blocked.id);
    if (check) check.failureClass = blocked.failureClass;
  }
  if (blocked) {
    const report: OnboardReport = {
      step: "setup",
      ready: false,
      checks,
      next: blocked.message,
    };
    if (blocked.failureClass) report.failureClass = blocked.failureClass;
    return report;
  }
  if (!facts.requirement) {
    return {
      step: "requirement",
      ready: true,
      checks,
      next: "Write .karigar/requirement.md, then run karigar develop.",
    };
  }
  return {
    step: "develop",
    ready: true,
    checks,
    next: "Run karigar develop.",
  };
}

function describe(check: OnboardCheck): string {
  if (check.id === "repo") {
    if (check.state === "connected") return `repo: connected (${check.detail})`;
    if (check.detail === "missing origin") return "repo: missing origin";
    return "repo: not a git repository";
  }
  if (check.id === "clickup" || check.id === "github") {
    if (check.state === "connected" && check.detail)
      return `${check.id}: connected (${check.detail})`;
    if (check.state === "skipped") return `${check.id}: skipped`;
    return `${check.id}: choose connect or skip`;
  }
  return `${check.id}: ${check.state === "ready" ? "ready" : "missing"}`;
}

export function formatOnboarding(report: OnboardReport): string {
  const lines = ["Karigar setup", "", ...report.checks.map(describe)];
  if (report.dryRun) lines.push("", "Dry run. Nothing was written.");
  lines.push("", `Next: ${report.next}`, "");
  return lines.join("\n");
}

function loadOnboarding(directory: string): OnboardRecord {
  const file = recordFile(directory);
  if (!existsSync(file)) return emptyRecord();
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as {
      schemaVersion?: number;
      clickup?: { state?: unknown; env?: unknown };
      github?: { state?: unknown; repo?: unknown };
    };
    if (parsed.schemaVersion !== 1) return emptyRecord();
    const clickupState = asChoice(parsed.clickup?.state);
    const githubState = asChoice(parsed.github?.state);
    const clickup: OnboardRecord["clickup"] = { state: clickupState };
    if (clickupState === "connected" && typeof parsed.clickup?.env === "string")
      clickup.env = parsed.clickup.env;
    const github: OnboardRecord["github"] = { state: githubState };
    if (githubState === "connected" && typeof parsed.github?.repo === "string")
      github.repo = parsed.github.repo;
    return { schemaVersion: 1, clickup, github };
  } catch {
    return emptyRecord();
  }
}

function saveOnboarding(directory: string, record: OnboardRecord): void {
  const file = recordFile(directory);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(record));
}

function clickupFrom(
  record: OnboardRecord,
  env: NodeJS.ProcessEnv,
): { state: ConnectorChoice; env?: string } {
  if (record.clickup.state === "skipped") return { state: "skipped" };
  if (
    record.clickup.state === "connected" &&
    record.clickup.env &&
    env[record.clickup.env]
  ) {
    return { state: "connected", env: record.clickup.env };
  }
  return { state: "missing" };
}

function githubFrom(record: OnboardRecord): {
  state: ConnectorChoice;
  repo?: string;
} {
  if (record.github.state === "skipped") return { state: "skipped" };
  if (
    record.github.state === "connected" &&
    record.github.repo &&
    GITHUB_REPO.test(record.github.repo)
  ) {
    return { state: "connected", repo: record.github.repo };
  }
  return { state: "missing" };
}

function gather(
  directory: string,
  record: OnboardRecord,
  io: OnboardIO,
  git = io.inspectGit(directory),
): OnboardFacts {
  const clickup = clickupFrom(record, io.env);
  const github = githubFrom(record);
  return {
    node: io.commandExists("node"),
    git: io.commandExists("git"),
    gitRepo: git.repo,
    origin: git.origin,
    cursorAgent: io.commandExists("cursor-agent"),
    pack: existsSync(path.join(directory, ".karigar", "pack.yaml")),
    requirement: existsSync(path.join(directory, ".karigar", "requirement.md")),
    clickup: clickup.state,
    clickupEnv: clickup.env,
    github: github.state,
    githubRepo: github.repo,
  };
}

function apply(
  record: OnboardRecord,
  parsed: Extract<Parsed, { ok: true }>,
): OnboardRecord {
  const clickup: OnboardRecord["clickup"] = parsed.skipClickup
    ? { state: "skipped" }
    : parsed.clickupEnv
      ? { state: "connected", env: parsed.clickupEnv }
      : record.clickup;
  const github: OnboardRecord["github"] = parsed.skipGithub
    ? { state: "skipped" }
    : parsed.githubRepo
      ? { state: "connected", repo: parsed.githubRepo }
      : record.github;
  return { schemaVersion: 1, clickup, github };
}

function parseArgs(args: string[]): Parsed {
  let setup = false;
  let json = false;
  let dryRun = false;
  let clickupEnv: string | undefined;
  let skipClickup = false;
  let githubRepo: string | undefined;
  let skipGithub = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "setup") {
      if (setup) return { ok: false, stdout: "validation: unknown command\n" };
      setup = true;
      continue;
    }
    if (arg === "--json") {
      json = true;
      continue;
    }
    if (arg === "--dry-run") {
      dryRun = true;
      continue;
    }
    if (arg === "--skip-clickup") {
      skipClickup = true;
      continue;
    }
    if (arg === "--skip-github") {
      skipGithub = true;
      continue;
    }
    if (arg === "--clickup-env") {
      const value = args[index + 1];
      if (!value || value.startsWith("--"))
        return { ok: false, stdout: "validation: missing --clickup-env\n" };
      clickupEnv = value;
      index += 1;
      continue;
    }
    if (arg === "--github-repo") {
      const value = args[index + 1];
      if (!value || value.startsWith("--"))
        return { ok: false, stdout: "validation: missing --github-repo\n" };
      githubRepo = value;
      index += 1;
      continue;
    }
    return { ok: false, stdout: "validation: unknown command\n" };
  }
  if (!setup && (skipClickup || skipGithub || clickupEnv || githubRepo)) {
    return {
      ok: false,
      stdout:
        "validation: connect and skip flags belong on karigar onboard setup\n",
    };
  }
  if (skipClickup && clickupEnv)
    return {
      ok: false,
      stdout: "validation: choose connect or skip for clickup\n",
    };
  if (skipGithub && githubRepo)
    return {
      ok: false,
      stdout: "validation: choose connect or skip for github\n",
    };
  if (clickupEnv && !ENV_NAME.test(clickupEnv)) {
    return {
      ok: false,
      stdout: "validation: clickup env name must match ^[A-Z_][A-Z0-9_]*$\n",
    };
  }
  if (githubRepo && !GITHUB_REPO.test(githubRepo)) {
    return {
      ok: false,
      stdout: "validation: github repo must be owner/name\n",
    };
  }
  return {
    ok: true,
    setup,
    json,
    dryRun,
    clickupEnv,
    skipClickup,
    githubRepo,
    skipGithub,
  };
}

function canSave(facts: OnboardFacts): boolean {
  const blocked = blocker(facts);
  return !blocked || blocked.id === "pack";
}

function emit(
  report: OnboardReport,
  json: boolean,
  exitCode: number,
  secrets: readonly string[],
): CommandOutput {
  const body = json ? JSON.stringify(report) : formatOnboarding(report);
  return { exitCode, stdout: redact(body, secrets) };
}

function secretsOf(env: NodeJS.ProcessEnv): string[] {
  return Object.values(env).filter(
    (value): value is string => typeof value === "string",
  );
}

function hasUserinfo(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.username.length > 0 || parsed.password.length > 0;
  } catch {
    return /\/\/[^/\s]+@/.test(url);
  }
}

function say(io: OnboardIO, text: string): void {
  io.write?.(text);
}

function askLine(io: OnboardIO, prompt: string): string | null {
  const answer = io.ask?.(prompt);
  return answer === undefined ? null : answer;
}

function askChoice(
  io: OnboardIO,
  prompt: string,
  allowed: readonly string[],
  hint: string,
): string | null {
  const aliases: Record<string, string> = { y: "yes", n: "no", s: "skip" };
  while (true) {
    const raw = askLine(io, prompt);
    if (raw === null) return null;
    const choice =
      aliases[raw.trim().toLowerCase()] ?? raw.trim().toLowerCase();
    if (allowed.includes(choice)) return choice;
    say(io, hint);
  }
}

function askOrigin(io: OnboardIO): string | null {
  while (true) {
    const raw = askLine(io, "Origin URL: ");
    if (raw === null) return null;
    const url = raw.trim();
    if (url && !hasUserinfo(url)) return url;
    say(io, "Origin URL must not include a password or a token.\n");
  }
}

function askClickup(
  io: OnboardIO,
): { state: "skipped" } | { state: "connected"; env: string } | null {
  while (true) {
    const choice = askChoice(
      io,
      "Connect ClickUp? [yes/skip] ",
      ["yes", "skip"],
      "Enter yes or skip.\n",
    );
    if (choice === null) return null;
    if (choice === "skip") return { state: "skipped" };
    while (true) {
      const raw = askLine(io, "ClickUp env var name [CLICKUP_TOKEN]: ");
      if (raw === null) return null;
      const name = raw.trim() || "CLICKUP_TOKEN";
      if (!ENV_NAME.test(name)) {
        say(io, "Enter an env name like CLICKUP_TOKEN.\n");
        continue;
      }
      if (!io.env[name]) {
        say(io, `${name} is empty.\n`);
        continue;
      }
      return { state: "connected", env: name };
    }
  }
}

function askGithub(
  io: OnboardIO,
): { state: "skipped" } | { state: "connected"; repo: string } | null {
  while (true) {
    const choice = askChoice(
      io,
      "Connect GitHub? [yes/skip] ",
      ["yes", "skip"],
      "Enter yes or skip.\n",
    );
    if (choice === null) return null;
    if (choice === "skip") return { state: "skipped" };
    while (true) {
      const raw = askLine(io, "GitHub repo (owner/name): ");
      if (raw === null) return null;
      const repo = raw.trim();
      if (GITHUB_REPO.test(repo)) return { state: "connected", repo };
      say(io, "Enter owner/name.\n");
    }
  }
}

function endOfInput(): CommandOutput {
  return { exitCode: 1, stdout: "validation: end of input\n" };
}

function interview(
  directory: string,
  dryRun: boolean,
  io: OnboardIO,
  secrets: readonly string[],
): CommandOutput {
  let record = loadOnboarding(directory);
  let git = io.inspectGit(directory);
  const factsNow = () => gather(directory, record, io, git);
  let facts = factsNow();
  if (!facts.node || !facts.git || !facts.cursorAgent) {
    return emit(nextOnboardingStep(facts), false, 1, secrets);
  }
  const runGit = io.runGit ?? defaultRunGit;
  if (!facts.gitRepo) {
    const answer = askChoice(
      io,
      "Initialize git in this directory? [yes/no] ",
      ["yes", "no"],
      "Enter yes or no.\n",
    );
    if (answer === null) return endOfInput();
    if (answer === "no")
      return emit(nextOnboardingStep(facts), false, 1, secrets);
    if (!dryRun) {
      if (runGit(directory, ["init"]).status !== 0) {
        return { exitCode: 1, stdout: "validation: git init failed\n" };
      }
      git = io.inspectGit(directory);
      if (!git.repo) git = { repo: true, origin: git.origin };
    } else {
      git = { repo: true, origin: git.origin };
    }
  }
  facts = factsNow();
  if (!facts.origin) {
    const url = askOrigin(io);
    if (url === null) return endOfInput();
    if (!dryRun) {
      if (runGit(directory, ["remote", "add", "origin", url]).status !== 0) {
        return { exitCode: 1, stdout: "validation: git remote add failed\n" };
      }
      git = io.inspectGit(directory);
      if (!git.origin) git = { repo: true, origin: url };
    } else {
      git = { repo: git.repo, origin: url };
    }
  }
  facts = factsNow();
  if (facts.clickup === "missing") {
    const clickup = askClickup(io);
    if (clickup === null) return endOfInput();
    record = { ...record, clickup };
  }
  facts = factsNow();
  if (facts.github === "missing") {
    const github = askGithub(io);
    if (github === null) return endOfInput();
    record = { ...record, github };
  }
  const live = factsNow();
  if (dryRun) {
    const report = nextOnboardingStep({ ...live, pack: true });
    report.dryRun = true;
    return emit(report, false, report.ready ? 0 : 1, secrets);
  }
  initProject(directory);
  saveOnboarding(directory, record);
  const saved = nextOnboardingStep(gather(directory, record, io, git));
  return emit(saved, false, saved.ready ? 0 : 1, secrets);
}

function readLineSync(prompt: string): string | null {
  process.stdout.write(prompt);
  const chunks: Buffer[] = [];
  const buffer = Buffer.alloc(256);
  while (true) {
    let read: number;
    try {
      read = readSync(0, buffer, 0, buffer.length, null);
    } catch {
      return null;
    }
    if (read === 0) {
      if (chunks.length === 0) return null;
      return Buffer.concat(chunks).toString("utf8").replace(/\r$/, "");
    }
    const slice = buffer.subarray(0, read);
    const newline = slice.indexOf(0x0a);
    if (newline >= 0) {
      chunks.push(slice.subarray(0, newline));
      return Buffer.concat(chunks).toString("utf8").replace(/\r$/, "");
    }
    chunks.push(Buffer.from(slice));
  }
}

function defaultCommandExists(command: string): boolean {
  const result = spawnSync("sh", ["-c", 'command -v "$1"', "sh", command], {
    encoding: "utf8",
  });
  return result.status === 0;
}

function defaultInspectGit(directory: string): {
  repo: boolean;
  origin: string | null;
} {
  const inside = spawnSync(
    "git",
    ["-C", directory, "rev-parse", "--is-inside-work-tree"],
    { encoding: "utf8" },
  );
  if (inside.status !== 0 || inside.stdout.trim() !== "true")
    return { repo: false, origin: null };
  const origin = spawnSync(
    "git",
    ["-C", directory, "remote", "get-url", "origin"],
    { encoding: "utf8" },
  );
  if (origin.status !== 0) return { repo: true, origin: null };
  const url = origin.stdout.trim();
  return { repo: true, origin: url || null };
}

function defaultRunGit(
  directory: string,
  args: readonly string[],
): { status: number } {
  const result = spawnSync("git", ["-C", directory, ...args], {
    encoding: "utf8",
  });
  return { status: result.status ?? 1 };
}

const defaultIO: OnboardIO = {
  commandExists: defaultCommandExists,
  inspectGit: defaultInspectGit,
  env: process.env,
  ask: readLineSync,
  write: (text) => {
    process.stdout.write(text);
  },
  runGit: defaultRunGit,
  interactive: Boolean(process.stdin.isTTY),
};

export function onboardCommand(
  args: string[],
  directory: string,
  io: OnboardIO = defaultIO,
): CommandOutput {
  const parsed = parseArgs(args);
  if (!parsed.ok) return { exitCode: 1, stdout: parsed.stdout };
  const secrets = secretsOf(io.env);
  if (!parsed.setup && !parsed.json && io.interactive === true && io.ask) {
    return interview(directory, parsed.dryRun, io, secrets);
  }
  if (!parsed.setup) {
    const report = nextOnboardingStep(
      gather(directory, loadOnboarding(directory), io),
    );
    return emit(report, parsed.json, report.ready ? 0 : 1, secrets);
  }
  if (parsed.clickupEnv && !io.env[parsed.clickupEnv]) {
    return {
      exitCode: 1,
      stdout: `validation: ${parsed.clickupEnv} is empty\n`,
    };
  }
  const merged = apply(loadOnboarding(directory), parsed);
  const live = gather(directory, merged, io);
  if (!canSave(live)) {
    const report = nextOnboardingStep(live);
    if (parsed.dryRun) report.dryRun = true;
    return emit(report, parsed.json, 1, secrets);
  }
  if (parsed.dryRun) {
    const report = nextOnboardingStep(live);
    report.dryRun = true;
    return emit(report, parsed.json, 0, secrets);
  }
  initProject(directory);
  saveOnboarding(directory, merged);
  const saved = nextOnboardingStep(gather(directory, merged, io));
  return emit(saved, parsed.json, saved.ready ? 0 : 1, secrets);
}
