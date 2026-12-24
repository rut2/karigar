export type SessionProbe = { id: string; ok: boolean };

export type Ticket = { n: number; name: string; body: string };

export type SessionIO = {
  tty: boolean;
  ask(prompt: string): string | null;
  write(text: string): void;
  actor(): string;
  probes(): SessionProbe[];
  packPresent(): boolean;
  initProject(): { wrote: string[] };
  validatePack(): { ok: boolean; sentence: string };
  readTickets(): { ok: true; tickets: Ticket[] } | { ok: false };
  saveHandles(handles: { clickup: string; github: string }): void;
  startRoster?(requirement: string): { exitCode: number; stdout: string };
  openBoard?(): string;
};

export type RunView = {
  id: string;
  status: string;
  decisionId?: string;
  hash?: string;
  acceptedLlmKeys: string[];
  gatesPassed: string[];
  unknownKeys: string[];
  pullRequestUrl?: string;
};

export type SessionApp = {
  previewInit(): void;
  ceremony(input: { type: string; goal?: string; position?: string }): { ok: boolean; error?: string };
  sprint(): { goal: string; ceremonies: string[]; skillPin: string };
  previewRun(): void;
  run(input: { requirement: string; workflowId: "feature"; skillPin: string }): {
    ok: boolean;
    runId?: string;
    error?: string;
  };
  active(): RunView | undefined;
  status(id: string): RunView | undefined;
  graph(id: string): { stages: { id: string }[] };
  decisions(id: string): unknown;
  evidence(id: string, hash: string): { pullRequestUrl?: string };
  skillsPending(): { id: string }[];
  pause(id: string): { ok: boolean; error?: string };
  resume(id: string): { ok: boolean };
  cancel(id: string): { ok: boolean };
  retry(id: string): { ok: boolean; error?: string };
  answer(id: string, decisionId: string): { ok: boolean; error?: string };
  approve(id: string, hash: string): { ok: boolean; error?: string };
  reject(id: string): { ok: boolean; error?: string };
  pinSkills(id: string): { ok: boolean; error?: string };
};

const CLUSTERS: { name: string; ids: string[]; ship?: boolean }[] = [
  { name: "Understand it", ids: ["research", "prd", "rules"] },
  { name: "How it should work", ids: ["ux-research", "ux", "design", "data", "arb", "security", "srr"] },
  { name: "Plan the work", ids: ["delivery", "plan"] },
  { name: "Build", ids: ["implement-senior", "implement", "review", "quality"] },
  { name: "Check", ids: ["qa-plan", "qa-explore", "verify", "contract", "performance", "accessibility", "triage", "uat-simulation"] },
  { name: "Your acceptance", ids: ["uat-decision"] },
  { name: "Ship and look back", ids: ["devops", "release", "sre-check", "docs", "retro", "pull-request"], ship: true },
];

const GITHUB_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;

type Chosen = { requirement: string; title: string };

export function runSession(io: SessionIO, app: SessionApp): { exitCode: number; stdout: string } {
  const lines: string[] = [];
  const say = (text: string) => {
    lines.push(text);
    io.write(text);
  };
  const finish = (exitCode: number) => ({ exitCode, stdout: lines.join("\n") });
  const ask = (text: string) => {
    say(text);
    return io.ask(text);
  };
  const stopped = (value: string | null) => (value ?? "").trim().toLowerCase() === "stop";
  const menu = (text: string, allowed: readonly string[]): string | "stop" => {
    for (;;) {
      const answer = ask(text);
      if (stopped(answer)) return "stop";
      const value = (answer ?? "").trim();
      if (allowed.includes(value)) return value;
    }
  };
  const pause = (id?: string) => {
    if (!id) return finish(0);
    const result = app.pause(id);
    if (!result.ok) {
      say(result.error ?? "validation");
      return finish(1);
    }
    return finish(0);
  };
  const actorReady = () => {
    if (io.actor().trim()) return true;
    say("missing_actor");
    return false;
  };

  function speak(current: RunView) {
    const produced = new Set([...current.acceptedLlmKeys, ...current.gatesPassed]);
    for (const cluster of CLUSTERS) {
      if (!cluster.ids.some((id) => produced.has(id))) continue;
      say(`${cluster.name}.`);
      if (cluster.ship) {
        say("Production was not deployed.");
        if (current.pullRequestUrl) say(`${current.pullRequestUrl} stays unmerged.`);
      }
    }
  }

  function settle(id: string): { exitCode: number; stdout: string } {
    let offeredPin = false;
    for (;;) {
      const current = app.status(id);
      if (!current) return finish(1);
      app.graph(id);
      app.decisions(id);
      if (current.hash) app.evidence(id, current.hash);
      speak(current);
      if (current.unknownKeys.length > 0 || current.status === "failed" || current.status === "blocked") {
        const lead = current.unknownKeys.length
          ? "The evidence is unknown. That is not a pass."
          : "The run failed.";
        const choice = menu(prompt([lead, "1. Try again", "2. Stop"]), ["1", "2"]);
        if (choice === "stop" || choice === "2") return pause(id);
        const result = app.retry(id);
        if (!result.ok) {
          say(result.error ?? "unknown");
          return finish(1);
        }
        continue;
      }
      if (current.status === "waiting_human") {
        if (!actorReady()) return finish(1);
        const words = ask(prompt(["Tell me your answer."]));
        if (stopped(words)) return pause(id);
        const result = app.answer(id, current.decisionId ?? "");
        if (!result.ok) {
          say(result.error ?? "validation");
          return finish(1);
        }
        continue;
      }
      if (current.status === "waiting_approval") {
        if (!actorReady()) return finish(1);
        const choice = menu(prompt(["A gate is waiting.", "1. Accept", "2. Refuse"]), ["1", "2"]);
        if (choice === "stop") return pause(id);
        const result = choice === "1" ? app.approve(id, current.hash ?? "") : app.reject(id);
        if (!result.ok) {
          say(result.error ?? "unauthorized");
          return finish(1);
        }
        continue;
      }
      const pending = app.skillsPending();
      if (pending[0] && !offeredPin) {
        offeredPin = true;
        const choice = menu(prompt(["A skill proposal is waiting.", "1. Submit it", "2. Leave it"]), ["1", "2"]);
        if (choice === "stop") return pause(id);
        if (choice === "1") {
          if (!actorReady()) return finish(1);
          const result = app.pinSkills(pending[0].id);
          say(result.ok ? "The engine accepted the pin." : "The engine refused the pin.");
          if (!result.ok && result.error) say(result.error);
        }
        continue;
      }
      if (current.status === "completed") {
        app.sprint();
        say("This run is complete. Run karigar again for another ticket.");
        return finish(0);
      }
      if (current.status === "paused" || current.status === "canceled") return finish(0);
      const choice = menu(prompt([`The run is ${current.status}.`, "1. Check again", "2. Stop"]), ["1", "2"]);
      if (choice === "stop" || choice === "2") return pause(id);
    }
  }

  if (!io.tty) {
    say("Run karigar in a terminal.");
    return finish(1);
  }
  const probes = io.probes();
  if (!probes.some((probe) => probe.id === "node" && probe.ok)) {
    say("Node is not installed. Install Node 24 or newer, then run karigar again.");
    return finish(1);
  }
  if (!probes.some((probe) => probe.id === "git" && probe.ok)) {
    say("Git is not installed. Install git, then run karigar again.");
    return finish(1);
  }
  const agents = probes.filter((probe) => probe.id === "codex" || probe.id === "cursor" || probe.id === "claude-code");
  if (agents.length > 0 && agents.every((probe) => !probe.ok)) {
    say("No coding agent is installed. Setup can finish. A model task waits until one is installed.");
  }

  if (!io.packPresent()) {
    const click = menu(prompt(["I can connect ClickUp, or skip it.", "1. Connect", "2. Skip"]), ["1", "2"]);
    if (click === "stop") return finish(0);
    let clickup = "skipped";
    if (click === "1") {
      for (;;) {
        const env = ask(prompt(["Which environment variable already holds the token?"]));
        if (stopped(env)) return finish(0);
        if (ENV_NAME.test((env ?? "").trim())) {
          clickup = (env ?? "").trim();
          break;
        }
      }
    }
    let github = "skipped";
    for (;;) {
      const choice = menu(
        prompt(["GitHub repository as owner/name, or skip.", "1. Enter owner/name", "2. Skip"]),
        ["1", "2"],
      );
      if (choice === "stop") return finish(0);
      if (choice === "2") break;
      const name = ask(prompt(["Type owner/name."]));
      if (stopped(name)) return finish(0);
      if (GITHUB_REPO.test((name ?? "").trim())) {
        github = (name ?? "").trim();
        break;
      }
      say("Use owner/name.");
    }
    app.previewInit();
    const yes = menu(
      prompt(["I would create the project pack and then check it. Nothing is saved yet.", "1. Yes", "2. No"]),
      ["1", "2"],
    );
    if (yes === "stop" || yes === "2") {
      say("Nothing was saved.");
      return finish(0);
    }
    io.saveHandles({ clickup, github });
    io.initProject();
    const check = io.validatePack();
    say(check.sentence);
    if (!check.ok) return finish(1);
  }

  if (io.openBoard) {
    const sentence = io.openBoard();
    if (sentence) say(sentence);
  }

  const existing = app.active();
  if (existing) {
    if (existing.status === "paused" || existing.status === "waiting_human" || existing.status === "waiting_approval") {
      const choice = menu(prompt(["A run is waiting.", "1. Continue", "2. Cancel"]), ["1", "2"]);
      if (choice === "stop") return pause(existing.id);
      if (choice === "2") {
        app.cancel(existing.id);
        return finish(0);
      }
      app.resume(existing.id);
    }
    return settle(existing.id);
  }

  const chosen = chooseTicket();
  if (chosen === "stop") return finish(0);
  const goal = chooseGoal(chosen.title);
  if (goal === "stop") return finish(0);
  const ceremonyYes = menu(
    prompt(["I would record sprint planning with that goal. Nothing is saved yet.", "1. Yes", "2. No"]),
    ["1", "2"],
  );
  if (ceremonyYes === "stop") return finish(0);
  if (ceremonyYes !== "1") {
    say("Sprint planning was not recorded.");
    return finish(0);
  }
  const recorded = app.ceremony({ type: "sprint-planning", goal, position: io.actor() });
  if (!recorded.ok) {
    say(recorded.error ?? "validation");
    return finish(1);
  }
  const sprint = app.sprint();
  if (sprint.goal !== goal) {
    say("Sprint did not record a goal. I will not start the work.");
    return finish(1);
  }
  say(`Sprint started. Goal: ${sprint.goal}`);
  app.previewRun();
  const start = menu(
    prompt(["I would start one feature run with that goal. Nothing is saved and no model starts.", "1. Yes", "2. No"]),
    ["1", "2"],
  );
  if (start === "stop") return finish(0);
  if (start !== "1") {
    say("The run was not started.");
    return finish(0);
  }
  const created = app.run({ requirement: chosen.requirement, workflowId: "feature", skillPin: sprint.skillPin });
  if (!created.ok || !created.runId) {
    say(created.error ?? "validation");
    return finish(1);
  }
  const roster = io.startRoster?.(chosen.requirement);
  if (roster) {
    if (roster.stdout) say(roster.stdout);
    if (roster.exitCode !== 0) return finish(roster.exitCode);
  }
  return settle(created.runId);

  function chooseTicket(): Chosen | "stop" {
    let tickets: Ticket[] | undefined;
    try {
      const list = io.readTickets();
      if (list.ok && list.tickets.length > 0) tickets = list.tickets;
    } catch {
      tickets = undefined;
    }
    if (tickets) {
      const linesForTickets = ["Which ticket should we work on?"];
      for (const ticket of tickets) {
        linesForTickets.push(`${ticket.n}. ${ticket.name}`);
        linesForTickets.push(ticket.body.split("\n")[0] ?? ticket.body);
      }
      for (;;) {
        const pick = ask(prompt(linesForTickets));
        if (stopped(pick)) return "stop";
        const ticket = tickets.find((item) => String(item.n) === (pick ?? "").trim());
        if (!ticket) continue;
        const used = confirm(ticket.body);
        if (used === "stop") return "stop";
        if (used) return { requirement: ticket.body, title: ticket.name };
      }
    }
    for (;;) {
      const text = ask(prompt(["What should we build?"]));
      if (stopped(text)) return "stop";
      const requirement = (text ?? "").trim();
      if (!requirement) continue;
      const used = confirm(requirement);
      if (used === "stop") return "stop";
      if (used) return { requirement, title: requirement.split("\n")[0] ?? requirement };
    }
  }

  function confirm(text: string): boolean | "stop" {
    const choice = menu(prompt([`We will build: ${text}`, "1. Use this", "2. Change it"]), ["1", "2"]);
    if (choice === "stop") return "stop";
    return choice === "1";
  }

  function chooseGoal(title: string): string | "stop" {
    let goal = title;
    for (;;) {
      const choice = menu(prompt([`Proposed sprint goal: ${goal}`, "1. Use this", "2. Type another sentence"]), ["1", "2"]);
      if (choice === "stop") return "stop";
      if (choice === "1") return goal;
      const typed = ask(prompt(["Type the sprint goal."]));
      if (stopped(typed)) return "stop";
      if ((typed ?? "").trim()) goal = (typed ?? "").trim();
    }
  }
}

function prompt(parts: readonly string[]): string {
  return [...parts, "Stop ends this."].join("\n");
}
