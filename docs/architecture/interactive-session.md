# Karigar interactive session

| Field | Value |
|---|---|
| Status | Host experience design |
| Date | 22 December 2026 |
| Follows | [Modular design](design.md), [Karigar PRD](../prd/Karigar-PRD.md) version 1.1 |
| Changes module boundaries | No |

This document defines how the CLI host talks to a person. It does not change product rules, ports, or the application command list. [design.md](design.md) stays the boundary contract. A sentence in this file that needs a new command, a new schema, or a new import is wrong: [design.md](design.md) section 11 would have to change first, in the same pull request. This design needs none of those changes.

The audience is a non-technical or vibe coder. They run one command. They answer in plain language. They do not learn flags, stage ids, or decision ids.

## 1. What the person does today

A first run is many commands. The CLI in `packages/cli/src/main.ts` dispatches `onboard`, `develop`, `sprint`, `answer`, `status`, `pause`, `resume`, `release`, and `watch` as separate actions. Several of those actions persist sprint and run facts in the host instead of through the application pipeline.

`onboard` asks the setup questions. After that, the person must write `.karigar/requirement.md`, then run `develop`. A `waiting_human` pause is cleared with `answer --decision` and `--revision`. `sprint` writes ceremony records in the host and prints JSON. It does not ask for a goal.

The PRD primary journey (section 3.1) starts at `karigar init` and assumes the person knows the next command. This experience keeps that journey and renders it as one conversation. It does not add a second workflow engine.

## 2. Choice

| Approach | Result |
|---|---|
| CLI prompts that also write sprint JSON, requirement files, and stage acceptance | Rejected. Disk and domain writes belong to adapters behind application ([design.md](design.md) sections 2.1 and 5). |
| A session pack of beats inside `@karigar/workflows` or `@karigar/contracts` | Rejected. Packs are roles, skills, workflows, ceremonies, and policies ([design.md](design.md) section 6). Hosts do not import each other ([design.md](design.md) section 2.1). Contracts stay free of prompt text. |
| Prompts and a session state machine inside `@karigar/application` | Rejected. Application would own user-facing copy and a second cursor beside `status`. |
| Sentences in `@karigar/cli`. Reads and commits go through the application surface. | Chosen. |

`@karigar/cli` holds the sentences. It reads the queries in [design.md](design.md) section 5.2 and submits the commands in section 5.1. Domain state stays in the `StateStore`. The future web client submits the same commands and renders the same queries ([design.md](design.md) sections 7.2 and 7.3). SDK callers stay on `createKarigar` and do not load these sentences.

Prompt sentences live in the CLI package. `@karigar/web` does not import the CLI. It may repeat the sentences later. It must not repeat the rules. The shared contract is section 5, which section 7.2 already exposes as HTTP and SSE.

## 3. Boundaries

Hosts translate input into commands and queries. They do not own gates, sprints, or confidence rules ([design.md](design.md) section 2).

The host may talk at every stage. It submits a human command only when `status` already reports `waiting_human`, `waiting_approval`, or `humanRequired`, or when the person is confirming a command preview in section 6. A question that blocks the workflow between stages is a gate. This design adds none.

Application commands this session commits:

| Talk | Command |
|---|---|
| Save the project | `init`, then `validate` |
| Start the work | `run` |
| Leave and come back | `pause`, `resume` |
| Abandon an active run | `cancel` |
| Try a failed or unknown attempt again | `retry` |
| Accept or refuse a human gate | `approve`, `reject` |
| Answer a decision that is waiting | `answer` |
| Record this person's ceremony words, including the sprint goal | `ceremony` |
| Submit a skill proposal that is already pending | `pinSkills` |

Application queries this session reads:

| Screen | Query |
|---|---|
| Where the work stands, including the next human wait | `status` |
| Which stages produced what | `graph` |
| Decision records | `decisions` |
| Gate evidence and artifact refs | `evidence` |
| Goal, backlog, ceremony records, skill pin | `sprint` |
| Proposals blocked on agreement, confidence, eval, or a person | `skillsPending` |

Queries are read-only. A query cannot change a gate or a pin.

Rules that stay where [design.md](design.md) put them:

- Adapters are the only modules that touch disk, processes, or the network. The host does not write `.karigar/requirement.md`, `sprint.json`, or a domain session file. The sprint goal, answers, and accepted stages live in the `StateStore`. Crash resume comes from that store.
- A host cursor file, if the CLI keeps one, stores only which prompt is on screen and unsent draft text. Losing it is recoverable from `status`. It is not a contract schema and not a server row.
- Section 5.2 has no backlog query. This design does not add one. The CLI composition root, which already wires adapters, may read a ClickUp list for display. The chosen text is only the requirement argument to `run`.
- The runtime port refuses interactive stdin. The worker stays headless. Human text is an `answer`, `approve`, `reject`, or `ceremony` command. It is never stdin to Codex, Cursor, or Claude.
- `approve`, `reject`, `answer`, and `pinSkills` require an actor. Local mode uses the OS user plus the pinned approver list. A missing actor is an error. A person who is not on that list is refused by the engine. The host repeats that refusal in a sentence.
- Dry-run stops after the core fold, persists nothing, and does not launch a billable model task. The host uses that preview before `init` side effects, before `ceremony`, and before `run`. The real command runs only after the person says yes. `karigar onboard --dry-run` remains the scripted form of the setup preview.
- `cancel` reconciles external processes before cleanup. Start over on an active run is `cancel`. The host does not hot-swap a workflow or a skill pin onto an active run.
- Core marks `humanRequired` for production, security acceptance, risk-tier downgrade, genuine UAT, and governance. High confidence does not clear that flag. The host displays the wait. A `waiting_human` decision submits `answer`. A gate submits `approve` or `reject`. The engine decides.
- `pinSkills` succeeds only when `evaluateRetro` and the eval gate pass. The host displays `skillsPending` and submits the command. It does not decide the pin.
- `run` copies the sprint skill pin onto the run. Later pin commands do not rewrite that run. The real `run` is submitted only after `sprint` shows the planning ceremony for this sitting.
- Model processes start only for `llm` tasks. The host does not call a model to draft a sprint goal or a question. The suggested goal is the ticket title. Later wording comes from artifacts the engine already stored.
- Local concurrency stays 1 to 4. This session drives one run. That is a host choice, not a new core rule.
- `allowProductionDeployment` stays false. Section 5.1 has no production-deploy command. The host never asks a question whose yes deploys to production. A production `humanRequired` wait, if `status` reports one, is an `approve` or `reject` with an actor. The engine still does not deploy.
- The pull request stays unmerged. The host does not add a merge command.
- No token prompt. No secret in the repo or on a contract object. ClickUp is an environment-variable handle through `SecretBroker`. The token must already be in that variable.
- Side effects keep the application idempotency key: action, external system, logical entity, expected version. A failed attempt is `retry`, which reconciles and reuses accepted artifact hashes. The host does not start a second `run` for the same work.
- A port result of `unknown` is not a pass. The host says what the evidence says and offers `retry` or `pause`.

`--json`, a pipe, or a non-TTY never prompts. No arguments and no TTY prints one sentence telling the person to run `karigar` in a terminal, then exits 1. `--json` keeps today's JSON for the existing subcommands. Those subcommands stay for scripts, CI, and the SDK. The empty-argv path is this conversation.

## 4. First run

This session is on the onboarding path. A first-time user cannot finish setup or the next step without it. When it is implemented, the documented start becomes `npx karigar`. The PRD and the README change in that same implementation, not in this document. Connect or skip still advances. The setup beat does not call a network API, does not put a secret in the repo, and does not start a runtime.

## 5. Entry

`karigar` with no arguments, on a TTY:

| State | What the host does |
|---|---|
| No project pack | Computer check, then setup. |
| Pack present, `status` has no active run | Ask which ticket to work on. |
| `status` reports a paused or waiting run | Ask to continue or cancel. Continue calls `resume`. Cancel calls `cancel` and reconciles first. Cancel does not delete the repo or the pack, and it does not swap pins on that run. |

The computer check is CLI-only. It speaks Node, git, a git repo, and runtime probes in sentences. Missing Node or git stops with one install sentence. A missing runtime is a warning: setup can finish, and an `llm` task waits until a runtime probe succeeds. This beat is not an application command and is not part of the web host contract. Probes use the host environment and the `Runtime` port. They do not go through a new query.

## 6. The conversation

Each prompt is a few sentences, then a numbered choice or a blank line. Every prompt includes stop. Stop calls `pause` when a run exists, then exits. Before a run exists, stop exits without a domain write. The person never types a flag, a stage id, or a decision id.

```mermaid
flowchart TD
  startNode[karigar] --> computer[Computer check]
  computer --> setup[Preview then init and validate]
  setup --> ticket[Requirement text]
  ticket --> sprint[Preview then ceremony]
  sprint --> preview[Preview then run]
  preview --> loop[status graph evidence]
  loop --> wait{Engine waiting?}
  wait -->|answer approve reject ceremony retry| loop
  wait -->|person stops| stopNode[pause]
  wait -->|run complete| nextNode[sprint query and next step]
```

The order is fixed. `run` copies the sprint pin (WF-15 in [design.md](design.md) section 10). The planning ceremony is committed, and `sprint` returns that goal, before the dry-run of `run` in section 6.4 and before the real `run`. A dry-run persists nothing and does not pin the run.

### 6.1 Setup

Asked only when the project pack is missing. Choices match today's onboard facts: ClickUp connect or skip, GitHub `owner/name` or skip.

The host shows a dry-run of `init` in one sentence. Yes submits `init`, then `validate`. Connector handles go in `.karigar/`. State stays in the store under `.karigar-local/` through the sqlite adapter. No ClickUp fetch. No runtime.

### 6.2 Which ticket

One requirement for this sitting.

- ClickUp adapter wired: the composition root reads that list once (Ready, tag `karigar`) and shows a number, a name, and one line. The person types a number. The task body is the requirement. This read is display only. It is not a section 5 query and not a gate. Application does not import the ClickUp adapter.
- Adapter missing, empty list, or read error: ask "What should we build?" That text is the requirement. The local integration adapter persists markdown when a later `run` tells it to. The host does not write the requirement file itself.
- Read the requirement back. The person uses it or changes the text. That confirmation is display only. It is not a gate.

### 6.3 Sprint plan

Show the ticket title as the proposed goal. No model call. The person accepts it or types another sentence.

The host shows a dry-run of `ceremony` for sprint planning. Yes submits `ceremony`. The goal sentence and this person's position are the ceremony input [design.md](design.md) section 5.1 already records. There is no separate goal command. The host then reads `sprint` and says "Sprint started. Goal: ..." only if that query returns the goal. If it does not, the host stops this sitting before section 6.4 and does not submit `run`. The host does not write ceremony JSON. One ticket in this sitting does not change the engine cap of 1 to 4.

### 6.4 Start the work

Offered only after `sprint` has returned the goal from section 6.3. The host shows a dry-run of `run` with workflow id `feature`: what the fold would do, in a few sentences. Nothing is saved and no model starts. Yes submits `run` for real. The run carries the sprint pin from section 6.3.

A later failure is `retry`, not a second `run`.

### 6.5 While the run is active

The host renders [packages/workflows/feature.json](../../packages/workflows/feature.json) from `graph` and `status`. Stage order stays the compiled pack. The host may use plain names for clusters of stages. It must not reorder, skip, or insert a human gate between them. It speaks a cluster only when `graph` shows those stages produced.

| Plain name | Stage ids | What the person hears |
|---|---|---|
| Understand it | `research`, `prd`, `rules` | What the stored artifacts say this work is. |
| How it should work | `ux-research`, `ux`, `design`, `data`, `arb`, `security`, `srr` | A few sentences from those artifacts. A blocking finding is whatever `graph` or `decisions` already marks blocking. The host reports that finding. It submits a command only when `status` is already waiting, or when the person chooses `retry` or `pause`. |
| Plan the work | `delivery`, `plan` | Task lines from the stored artifacts. This does not open a second planning ceremony. |
| Build | `implement-senior`, `implement`, `review`, `quality` | The branch from the integration evidence. On failure or `unknown`, what the evidence says, then retry (`retry`) or stop (`pause`). The pull request link when the broker has one. It stays unmerged. |
| Check | `qa-plan`, `qa-explore`, `verify`, `contract`, `performance`, `accessibility`, `triage`, `uat-simulation` | What `evidence` recorded. `unknown` is not a pass. |
| Your acceptance | `uat-decision`, and any other genuine UAT `humanRequired` | Asked only when `status` is waiting. A `waiting_human` decision submits `answer`. A gate wait submits `approve` or `reject`. Both carry the actor and the artifact hash. `uat-simulation` cannot satisfy that wait. |
| Ship and look back | `devops`, `release`, `sre-check`, `docs`, `retro`, `pull-request` | Production was not deployed. The feature `retro` stage is spoken from stored artifacts. Ceremony questions stay in section 6.6. When `skillsPending` has a proposal, the host may submit `pinSkills` with the actor. The engine accepts or refuses it. |

While a wait is open, the host shows the current cluster from `status` without a special command. `decisions` and `evidence` are the same plain-language screen. They stay read-only.

A decision wait submits `answer` with the actor, the decision id from `status`, and the artifact hash. A gate wait submits `approve` or `reject` the same way. The person does not type those ids. A stale hash or a second answer is the engine's refusal. This path speaks that refusal as a sentence. `--json` leaves it as JSON.

### 6.6 Ceremonies after planning

Sprint planning is section 6.3. Daily scrum, sprint review, and retrospective are asked only when `sprint` or `status` says that ceremony is waiting for this person. The host submits `ceremony` with this person's words as their participant position. It does not mark a ceremony recorded by itself. It does not invent other participants, attendance, interviews, or a passed eval.

### 6.7 Done

When `status` says the run is complete, the host reads `sprint` and gives one next step: run `karigar` again for another ticket.

## 7. How today's commands map

Scripts and the SDK keep every command. For a person in this session:

| They used to run | This session does |
|---|---|
| `onboard` | Section 6.1: `init` and `validate`, with adapter handles in the project pack. |
| Writing `.karigar/requirement.md` by hand | Section 6.2. The requirement is an argument to `run`. The local adapter writes markdown when `run` says to. |
| `sprint` | Section 6.3: `ceremony`, then the `sprint` query. |
| `develop` | Section 6.4: the one `run`. The host does not keep a parallel develop state machine. |
| `answer --decision --revision` | Section 6.5: `answer` when `status` is `waiting_human`. |
| `release`, `production` | No deploy question. The ship cluster states that production was not deployed. |
| `status`, `graph`, `evidence` | Spoken from those queries while the person waits. |
| `pause`, `resume` | Stop, and the next `karigar`. |
| Start over | `cancel`. |
| `watch clickup` | Not this path. Section 6.2 reads the list once before any `run`. |

## 8. Talk and errors

Interactive stdout is sentences and numbered choices, rendered from query results. The host does not invent a pass, a pin, a merge, or a deploy. `validation: missing requirement` becomes "Tell me what to build."

## 9. Later browser host

`@karigar/server` and `@karigar/web` stay unbuilt ([design.md](design.md) sections 3.3, 7.2, and 9). When they exist, forms submit section 5.1 and pages render section 5.2, including status, the graph, decision reviews, ceremony records, and skill proposals. The page may show a decision and collect an answer. The engine decides whether that answer unlocks work. The page does not score confidence, pass or fail a gate, pin a skill, or change a risk tier ([design.md](design.md) section 7.3). The computer check in section 5 stays on the CLI. No new HTTP route is required for this experience, and this document defines none.

## 10. Out of scope

- Implementing the session.
- Editing [design.md](design.md), the PRD, or the README in the change that adds this document.
- A new application command, a backlog query, a session schema in contracts, or a prompt pack.
- A domain session file.
- Attaching the terminal to a runtime.
- A multi-ticket sprint, merging the pull request, token prompts, webhooks, Postgres, or a visual workflow designer.
- Changing gates, confidence, ceremony agreement, or `allowProductionDeployment`.

## 11. Doc delta for the implementation change

This file does not apply the delta. The implementation that builds the session updates both, together, because they change the documented first run:

| Document | Change |
|---|---|
| PRD section 3.1, step 1 | The primary entry is `karigar` with no arguments. `init` remains the application command the host submits during setup. |
| README "Start here" | The documented start is `npx karigar`. |

## 12. Acceptance

This document has no open placeholder. Each human commit in section 6 names a section 5 command, or it is display-only. No sentence adds a gate, a pack kind, a contract schema, or a [design.md](design.md) edit. Setup does not call the network, store a secret, or start a runtime. Dry-run persists nothing and starts no model. The real `run` follows a recorded sprint ceremony. The runtime receives no stdin.
