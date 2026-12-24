# Karigar platform roadmap

| Field | Value |
|---|---|
| Status | Proposed vision. H0 is the accepted baseline. H1 through H6 are not in development. |
| Date | 22 December 2026 |
| Sources | [Karigar PRD](../prd/Karigar-PRD.md) version 1.1, [modular design](../architecture/design.md), [delivery program](2026-12-21-delivery-program.md) |
| Tracker | [Karigar platform roadmap](/Users/rut2/.cursor/projects/Users-rut2-Documents-workspace-pulsewise-code-hacks-karigar/canvases/karigar-platform-roadmap.canvas.tsx) |
| Survey | December 2026. Agent-Agile, osmove/backlog, Slipwright, Paca, Roll, MetaGPT, AgileCoder, ChatDev, OpenHands SDK, Goose, Plandex, multi-SWE-agents, agent-backlog. |

This file records the program after M5. It does not change product rules, and it does not start a sprint. The [delivery program](2026-12-21-delivery-program.md) remains the record of M0 through M5. The PRD remains the rulebook.

The canvas is the visual page. Its horizon statuses and feature lists are a copy of this file. When a status changes, edit this file and the matching data in the canvas in the same change.

Karigar's own repository is product zero. This document is the first roadmap the team will later maintain. Maintaining it in the engine waits for a separate request to start H1.

## Promise

Given a product context (repository, docs, constraints, and a human goal), Karigar proposes a roadmap, the human accepts scope, and the same team executes the accepted horizon.

```mermaid
flowchart LR
  context[ProductContext]
  roadmap[RoadmapRevision]
  backlog[SprintBacklog]
  run[WorkflowRun]
  evidence[Evidence]
  view[ReadModel]
  context --> roadmap
  roadmap --> backlog
  backlog --> run
  run --> evidence
  evidence --> roadmap
  roadmap --> view
  evidence --> view
```

The engine is the only writer of gates, confidence, and done. A canvas, a future web client, ClickUp, and an MCP host read that state.

## How to read a status

| Status | Meaning |
|---|---|
| accepted | Shipped and signed. Today this is only H0, which is M0 through M5. |
| proposed | Written here as future work. No package, command, or test exists for it yet. |

## Locked constraints

These stay true in every horizon.

- One application service. The CLI, the SDK, and a future server are hosts. A UI contains no gate, sprint, or confidence logic.
- Core stays pure. Adapters are the only modules that touch disk, network, or vendor SDKs.
- High confidence or a human. Scope acceptance, production, security acceptance, risk-tier downgrade, genuine UAT, and governance stay human-owned. `allowProductionDeployment` stays false.
- Evidence before status. A roadmap item is done only when its acceptance criteria have evidence or a named exception.
- Active runs stay pinned. Skills, workflows, and policy do not hot-swap.
- Dry-run persists nothing and starts no runtime.
- Agents do not invent interviews, metrics, citations, or attendance.
- ClickUp stays an optional projection. The orchestrator owns execution state.

## Horizons

One horizon is demonstrable before the next one starts. None of H1 through H6 starts from this document.

| Horizon | Name | Status | Scope | Exit |
|---|---|---|---|---|
| H0 | Baseline | accepted | M0 through M5. Single-requirement engine, ClickUp and SCM, Scrum cadence, staging release, plugin ports. The local board shipped later and does not start H3. | Delivery program accepted on 21 December 2026. |
| H1 | Roadmap domain | proposed | Contracts and pure core for `ProductContext`, the outcome hierarchy, the ideas inbox, story cards, typed reports, and revision branches. Commands and queries on the application service. CLI readback. No new host. | A revision survives crash resume. A medium-confidence scope change pauses. A human edit lands in the accepted revision. A query returns the trace. Dogfood uses this file: one accepted revision, one epic sliced, the rest left as one line, one item bound to a dry-run. |
| H2 | Planning loop | proposed | Pack workflow for the eight-question intake, kill or reshape, critic panel, frozen contracts, worker-readiness, prerequisite check, and roadmap review. Human scope acceptance. Replan produces a new revision and invalidates dependent gates. Cost routing follows the card test. | One fixture product goes from a context folder to an accepted now-horizon and a sprint goal. A path collision refuses to launch. A missing prerequisite pauses. Decision records exist for each of those. |
| H3 | Visual control surface | proposed | `@karigar/server` read API, an MCP host, and a static `@karigar/web` client. Now, next, and later. One board for humans and agents. Readiness before spend. Demo brief from typed reports. Blockers, confidence queue, evidence, and cost. | The UI cannot pass a gate. A second client sees the same revision after refresh. This canvas becomes a client of the same queries. |
| H4 | Multi-product control plane | proposed | Registry, quotas, worker partition, portfolio read model, and swappable targets (sources, repos, sandboxes, executors) with the same run shape. Local stays the default. | Karigar plus one second fixture product run without a shared backlog or a shared skill pin. The M5 scale test still holds. No cross-product leak. |
| H5 | Closed loop | proposed | Control set, code graph on each candidate, takeover that keeps finished phases, incident intake, outcome connectors, and learnings as the only memory the next horizon reads. Skill pins cite roadmap misses. Engine SLOs cover dispatch, durability, and sync lag from PRD section 16. | A missed outcome opens a human review and leaves scope unchanged. A previously green check fails integration if it regresses. |
| H6 | Platform productization | proposed | Stable public SDK for context and roadmap, published conformance, optional marketplace, and a hosted edition only after a separate human approval. Windows waits for its conformance lane. | A second party passes conformance without a core diff. Hosted mode stays off until that separate approval. |

## Platform features

Deterministic product surface. Agents propose. The engine accepts, stores, and enforces.

| ID | Feature | What it holds | Horizon |
|---|---|---|---|
| PF-01 | Product context pack | Versioned snapshot of sources, audience, current system, constraints, non-goals, and provenance. A claim without a source stays an assumption. | H1 |
| PF-02 | Product registry | Many products on one engine. Partition, quota, and authorization per product. No cross-product reads. Karigar itself is the first product. | H4 |
| PF-03 | Roadmap aggregate | Objective plus counter-metric, initiative, epic with a demo sentence, story card, and an ideas inbox that is not yet executable. Later horizons stay one line. Every change is a new revision. A revision can branch and rewind. The sprint runs the accepted branch. | H1 |
| PF-04 | Trace chain | Outcome to initiative to epic to story to sprint goal to run to candidate SHA to typed report. PRD section 17.4 reports become queries on this chain. | H1 |
| PF-05 | Planning commands | `captureContext`, `proposeRoadmap`, `acceptRoadmap`, `reviseRoadmap`, `branchRoadmap`, beside today's `run`, `approve`, `answer`, `ceremony`, and `pinSkills`. Accept can include human edits. Reject stores a reason. | H1 |
| PF-06 | Control set and prerequisites | Accepted checks re-run at integration. A human-only prerequisite blocks launch until it verifies. A mid-run gap pauses the run. | H2, H5 |
| PF-07 | Read models | Roadmap, blockers, confidence waits, evidence coverage, cost, ceremony records, skill pin. Queries stay read-only. | H1 |
| PF-08 | Visualization hosts | CLI `--json` first. This canvas for the vision. Then `@karigar/server`, `@karigar/web`, and an MCP host. Live updates over SSE. The visual cannot mark done. | H3 |
| PF-09 | Reliability plane | Schema migration and backup (AT-20), leases and fencing, idempotent effects, `unknown` reconciliation, budgets, backpressure, dead letter, retention, and per-product isolation. Local mode stays SQLite. Distributed mode stays the same ports on Postgres and object storage. | H4, H5 |
| PF-10 | Dynamic packs | Roles, workflows, policies, and gates per product as data. A new product does not fork core. Plugin conformance stays the extension path. | H2 |

Reliability items called out so they stay features:

- The control plane and stateless workers stay separate. Workers lease, heartbeat, upload artifacts, and emit events.
- Every external effect keeps an idempotency key. Ambiguous results stay `unknown` until reconciliation.
- Per-product concurrency, provider circuit breakers, and budget exhaustion pause work.
- Content-addressed artifacts. Accepted work is not billed again.
- Schema migrations are tested forward and back. Audit records follow the retention policy.
- Local-first remains the default. Network is explicit.

## Agentic features

Role work on the same confidence gate. The default roster in PRD section 5.2 already names the actors.

| ID | Feature | Who | Horizon |
|---|---|---|---|
| AF-01 | Intake | `product-researcher` and `business-analyst` run eight questions against the given context. Missing facts become questions. The brief ends in proceed, reshape, or kill. A commercial product also gets a sourced market note. | H2 |
| AF-02 | Critic panel | Before execution spend: product critic, spec auditor (worker-readiness), execution auditor (path collisions). Block findings must be fixed. Flag findings wait for the human. The panel is fresh context and does not implement. | H2 |
| AF-03 | Roadmap proposal | `product-manager` proposes objectives, counter-metrics, initiatives, and epic order. Epic 1 is the walking skeleton. The owner can edit, then accept. Low confidence escalates. | H2 |
| AF-04 | Feasibility pass | `architect` and `arb-reviewer` attach boundaries, failure modes, cost, and a code graph for a brownfield repo. Contracts for the current epic freeze before stories start. They cannot approve their own material design. | H2 |
| AF-05 | Decomposition | `delivery-manager` and `tech-lead` fully slice only the accepted now-horizon. Each story has a goal, owned paths, a command grader, and the contracts it consumes. A card that still needs the worker to infer intent goes back to slicing. Plan acceptance in PRD section 8.6 stays in force. Replan cap stays at 2, then a human. Stronger models plan and integrate. Cheaper models execute ready cards. The independent reviewer stays on the mandated runtime. | H2 |
| AF-06 | Execution | The existing implement, review, QA, and release loop runs only accepted items. | H0 |
| AF-07 | Roadmap review | A ceremony on the sprint cadence. The team inspects the demo sentence, the control set, and what to drop or pull forward. A redo adds an acceptance check. Objections and governance wait for a human, same as the retrospective rule. | H2 |
| AF-08 | Takeover | A human can stop a phase, push their own commits, and resume. The architect reads the human diff against the plan. Finished phases stay finished. | H5 |
| AF-09 | Drift detection | `learning-agent` compares roadmap claims to typed reports and writes learnings for the next horizon. A miss becomes a retro issue. It does not rewrite the roadmap alone. | H5 |
| AF-10 | Outcome check | Success measures come from connected analytics or explicit human input. Missing data stays missing. | H5 |
| AF-11 | Self-maintenance | On the Karigar repo, the team files roadmap revisions, defects, and skill proposals through the same loop. Governance edits still wait for the human administrator. | H5 |

The eight intake questions, asked from the given context and only re-asked where the context is silent:

1. What do you show someone in 60 seconds when this is done?
2. Who uses it, and what single action must succeed?
3. What already exists: repo, designs, infra, decisions that stay put?
4. What are the hard constraints: stack, platform, budget, services already paid for?
5. What is out of scope for this horizon?
6. What is the riskiest unknown? That becomes epic 1.
7. What number means it worked, and what number must not get worse?
8. How much finished work should a person review at once?

## Borrowed epics

Surveyed in December 2026. These projects already turn intent into shipped software. Karigar keeps its engine laws and borrows the epics they have already found useful.

| Epic | Borrowed from | Lands in |
|---|---|---|
| Intake can proceed, reshape, or kill. A kill writes learnings and spends no execution budget. | [Agent-Agile](https://github.com/Peeyushmeher/agent-agile/blob/master/docs/DESIGN.md) | H2 |
| Outcome hierarchy: objective with a counter-metric, initiative, epic with a demo sentence, story card. An epic that serves no initiative is cut. Epic 1 is the walking skeleton. | Agent-Agile | H1, H2 |
| Slice the now-horizon only. Later horizons stay one line. A story is ready when a bounded worker can finish it from the card and frozen contracts. | Agent-Agile | H1, H2 |
| Critic panel before spend. Block or flag. The human accepts flags. A market critic runs only for a commercial product, with sources. | Agent-Agile | H2 |
| Human prerequisites block launch. A mid-run discovery pauses and records the gap. | Agent-Agile | H2 |
| Editable gates. The human can rewrite epics and stories before accept. A reject carries a reason. Redo turns that reason into a new acceptance check. | [Slipwright](https://github.com/ksksertac/slipwright), Agent-Agile | H1, H2 |
| Control set. Previously green checks re-run at integration. The set is capped. Oldest non-demo rows retire. | Agent-Agile | H5 |
| Memory baton. Resume reads a small state pointer. The next horizon reads context, the roadmap revision, and the last learnings. | Agent-Agile | H1, H5 |
| Ideas inbox stays separate from executable tasks. Acceptance promotes an idea onto the roadmap. | [osmove/backlog](https://github.com/osmove/backlog/blob/main/docs/ROADMAP.md) | H1 |
| Swappable targets, local first: sources, repos, sandboxes, executors, deploy. Same run shape in every combination. Remote is opt-in per layer. | osmove/backlog | H4 |
| One board. Humans and agents are rows on the same read model. MCP is another host. | [Paca](https://github.com/Paca-AI/paca) | H3 |
| Takeover keeps finished phases. A human push is pulled back and compared to the plan. | Slipwright | H5 |
| Standards pack per product, advisory or blocking, versioned, and kept out of the active pin. | Slipwright | H2 |
| Code graph updated on each accepted candidate. Agents read the graph. | [AgileCoder](https://github.com/FSoft-AI4Code/AgileCoder) | H5 |
| Roadmap revisions can branch and rewind. The accepted branch is the one the sprint runs. | [Plandex](https://docs.plandex.ai/intro/) | H1 |
| Typed receipt per story: verdict, command results, files touched, deviations. The demo brief is generated from those reports. | [Roll](https://github.com/seanyao/Roll), Agent-Agile | H1, H3 |
| Stronger models plan, review, and integrate. Cheaper models execute ready cards. Routing never moves a mandated independent reviewer or restricted data. | [multi-SWE-agents](https://www.ideals.illinois.edu/items/141691) | H2 |
| Command success checks with bounded retries. The model does not grade its own command gate. | [Goose recipes](https://goose-docs.ai/docs/guides/recipes/recipe-reference/) | H0, H2 |
| Sub-agents stay packs and tools. Coordination does not fork core. Save and recover the whole run. Incremental development on an existing repo. | [OpenHands SDK](https://proceedings.mlsys.org/paper_files/paper/2026/file/8ae9cf363ea625161f885b798c1f1f78-Paper-Conference.pdf), [MetaGPT](https://github.com/geekan/MetaGPT/blob/main/docs/ROADMAP.md) | H0, H1 |

Also named, and not copied wholesale: [agent-backlog](https://github.com/kinsbergen/agent-backlog), and the spec-kit, BMAD, and GSD family. Karigar already has six ceremonies in the PRD. Intake stays the eight questions above so those ceremonies are not joined by a second ritual.

Kept out of the survey so it does not dilute the platform:

- Dropping Scrum ceremonies, time-boxes, or the confidence gate to copy a scope-box doctrine.
- A waterfall software company, or a general zero-code agent studio. [ChatDev](https://github.com/openbmb/ChatDev) 2.0 is that second product.
- Automatic approval of low-risk gates. A supervisor may only recommend. The non-delegable list stays human.
- Replacing ClickUp. A shared board is a projection.
- Self-training and fine-tuning.
- An `llm_judge` grader as the default. It exists only when no command can decide, and the rubric is pinned on the card.

## Kept out of this roadmap

- A new coding IDE, model, or general-purpose agent chat.
- A visual workflow designer that bypasses core.
- Replacing ClickUp, GitHub, GitLab, or CI.
- Autonomous production deployment.
- A hosted multi-tenant edition inside H1 through H5. H6 records it as a separate human approval.

## How to update the tracker

1. Change the status word in the horizon table in this file.
2. Set the same `status` on that horizon in `HORIZONS` inside the canvas linked above.
3. When a feature moves horizon, change the horizon column here and in `PLATFORM_FEATURES` or `AGENTIC_FEATURES` in the same change.
4. Leave H1 through H6 at `proposed` until a human asks to start that horizon under its own task plan.
