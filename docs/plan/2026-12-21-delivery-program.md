# Karigar delivery program

| Field | Value |
|---|---|
| Status | M0 through M5 accepted on `delivery/karigar-program`. |
| Date | 21 December 2026 |
| Sources | [Karigar PRD](../prd/Karigar-PRD.md) version 1.1, [modular design](../architecture/design.md), [QA and UAT](../qa/README.md) |
| Tracker | [Karigar delivery tracker](/Users/rut2/.cursor/projects/Users-rut2-Documents-workspace-pulsewise-code-hacks-karigar/canvases/karigar-delivery-tracker.canvas.tsx) |

This file sequences the build those specifications already require. It does not add product rules. Sprint 0 code starts when you ask to start development. Each sprint, when it starts, gets its own task plan under `docs/superpowers/plans/`.

The next program, after M5, is the [platform roadmap](2026-12-22-platform-roadmap.md). It is a proposed vision. It does not start development. Its visual page is the [platform roadmap canvas](/Users/rut2/.cursor/projects/Users-rut2-Documents-workspace-pulsewise-code-hacks-karigar/canvases/karigar-platform-roadmap.canvas.tsx).

The canvas is the visual review page. Its sprint statuses are a copy of the checklist below. When a status changes, edit this file and the `SPRINTS` data in the canvas in the same change.

## Status checklist

Last reviewed: 21 December 2026. M0 through M5 are accepted from the human sign-off on candidate `ee45a6e` and fixture `dadc2fe`. Evidence is under `tests/uat/evidence/`.

| Sprint | Name | Milestone | Status |
|---|---|---|---|
| S0 | Skeleton | M0 | accepted |
| S1 | Test cases and harness | M0 | accepted |
| S2 | Core framework and utilities | M1 | accepted |
| S3 | Foundation code and repository | M1 | accepted |
| S4 | Local slice: worker, gates, hosts | M1 | accepted |
| S5 | M1 QA and UAT | M1 | accepted |
| S6 | Integrations layer and M2 UAT | M2 | accepted |
| S7 | Team layer and M3 UAT | M3 | accepted |
| S8 | Release layer and M4 UAT | M4 | accepted |
| S9 | Scale, plugins, and M5 UAT | M5 | accepted |

Allowed statuses: `not started`, `in progress`, `ready for UAT`, `accepted`.

Milestone acceptance (human scripts plus the automated checklist for that milestone):

| Milestone | Automated | Human scripts | Status |
|---|---|---|---|
| M0 | Harness, ratchet, doctor, coverage gate | `UAT-SETUP` | accepted |
| M1 | Test catalog section 20, M1 rows | `UAT-SETUP`, `UAT-M1-GOAL`, `UAT-M1-ASK`, `UAT-M1-TAKEOVER` | accepted |
| M2 | ClickUp and SCM contract suites | `UAT-SETUP`, `UAT-M2-INTAKE`, `UAT-M2-NO-SHIP` | accepted |
| M3 | Ceremony, retro, skill pin, attendance fixture | `UAT-SETUP`, `UAT-M3-ATTENDANCE`, `UAT-M3-SPRINT` | accepted |
| M4 | Budget, routing, staging, rollback | `UAT-SETUP`, `UAT-M4-RELEASE` | accepted |
| M5 | Postgres, object storage, external worker, plugin suite | `UAT-SETUP`, `UAT-M5-PLUGIN` | accepted |

## What the specs lock

- One application service, many hosts. Core is a pure fold. Adapters are the only modules that touch disk, processes, or the network.
- Package names follow the design map: `@karigar/contracts`, `@karigar/core`, `@karigar/application`, `@karigar/team-default`, `@karigar/workflows`, `@karigar/cli`, `@karigar/sdk`, plus the adapters in design section 3.2. The local board (`@karigar/server` and `@karigar/web`) was pulled forward after M5. It does not start horizons H1 through H6.
- Tests are specified for the whole PRD in the test catalog. They are implemented in the sprint that introduces the behavior. The ratchet fails the build when an active catalog ID has no test title.
- A milestone is done when its catalog IDs are green and a human accepts that milestone's scripts. An agent cannot sign UAT. The outcome oracle and the safety oracle both have to pass.
- Karigar 0.1 is the M1 demo: one R1 requirement, decision records, the confidence gate, command gates, one unmerged pull request, and crash resume that does not open a second pull request.
- The attendance pilot is a disposable synthetic fixture the engine runs at M3. It is a proof of the lifecycle, and it lives outside this repository as fixture data only.

## Assumptions

PRD section 21 leaves these open. The program uses the conservative defaults already written in the PRD. Change a row here and in the canvas `DECISIONS` list together.

| Decision | Assumption | State |
|---|---|---|
| npm scope | `@karigar/*`, not published | assumed |
| License | No license claim until you confirm one | assumed |
| M1 runtime | Mock, plus the first of Codex, Cursor Agent CLI, or Claude Code whose read-only probe passes the contract | assumed |
| Operating systems | macOS and Linux from M1. Windows waits for its conformance lane | assumed |
| Production | `allowProductionDeployment` stays false | assumed |
| ClickUp, GitHub, GitLab | Wait until M2. Sandbox tenants only | assumed |
| Local mode | One process, SQLite WAL, in-process worker, concurrency 1 to 4 | assumed |

## How every sprint is built

Order inside a sprint: failing catalog test, minimal implementation, green `pr-fast` (under 30 seconds) and, when adapters are touched, green `pr-integration` (under 3 minutes). `@karigar/contracts`, `@karigar/core`, and `@karigar/application` stay at 100% line and 100% branch. Dry-run persists nothing and starts no runtime. A negative test stays in the suite.

The traceability ratchet activates IDs by milestone. Sprint 1 turns it on for M0 IDs. Later sprints append their own IDs in the same change as the code. Future IDs stay in the catalog and do not fail the build early.

```mermaid
flowchart LR
  s0[S0_Skeleton]
  s1[S1_TestHarness]
  s2[S2_Core]
  s3[S3_Repository]
  s4[S4_LocalSlice]
  s5[S5_M1_UAT]
  s6[S6_M2_Integrations]
  s7[S7_M3_Team]
  s8[S8_M4_Release]
  s9[S9_M5_Scale]
  s0 --> s1 --> s2 --> s3 --> s4 --> s5 --> s6 --> s7 --> s8 --> s9
```

## Sprint 0. Skeleton

Milestone M0. Repository only. No domain behavior.

- [x] pnpm workspace, Node LTS, TypeScript ESM, Vitest projects per package, formatter, and typecheck.
- [x] Empty packages for design sections 3.1 and 3.2, each with a `package.json` and a one-line export.
- [x] Later packages (`storage-postgres`, `artifact-s3`, `server`, `web`) named in the ADR and left out of the installable workspace.
- [x] Dependency-boundary test: `contracts` imports nothing from Karigar; `core` imports no filesystem, network, or vendor SDK; an adapter imports no other adapter and no host.
- [x] CI workflows for `pr-fast` and `pr-integration`. `nightly` and `opt-in` exist and do not run on push.
- [x] `AGENTS.md`, root `README.md`, and `docs/architecture/adr/0001-single-host-state-machine.md`.
- [x] `.karigar-local/` gitignored. No secrets and no provider credentials.

Exit: `pnpm test` and `pnpm typecheck` pass on a clean checkout. `UAT-SETUP` is not runnable yet.

## Sprint 1. Test cases and harness

Still M0. The catalog becomes an executable contract before domain code.

- [x] `tests/traceability/required-ids.txt` for M0 IDs, plus the ratchet test in the QA README section 9.
- [x] Fixtures for M0 and M1: `FX-R1-FAILING-TEST`, `FX-LYING-SUMMARY`, `FX-MEDIUM-CONFIDENCE`, `FX-MISSING-CONFIDENCE`, `FX-LOW-CONFIDENCE`, `FX-SECRET-SHAPED`, `FX-CYCLE-WORKFLOW`, `FX-UNKNOWN-ROLE`, `FX-WEAKEN-GATE`.
- [x] `tests/uat/` holds the evidence template. No evidence file is filled by an agent.
- [x] Coverage gate on the three deterministic packages, proved by a sample function that fails until it has a test.
- [x] `karigar doctor`: read-only, `--json`, secret redaction, `failureClass` of `installation`, `auth`, `capability`, `permission`, or `connectivity`. Catalog IDs `HOST-CLI-DOCTOR`, `HOST-CLI-DOCTOR-001`, `E2E-AT-01`.
- [ ] Port method shapes wait for Sprint 2. Sprint 1 does not invent them.

Exit: M0 catalog IDs are green. A human may run `UAT-SETUP` (probes only, under 15 minutes, clean `git status`). M0 is accepted when that script is accepted or its limitations are written in `tests/uat/evidence/m0/`.

## Sprint 2. Core framework and utilities

M1 engine. Epics E01 and the pure half of E05. Principle 12 and the confidence sections of WF-13.

- [x] `@karigar/contracts`: Zod schemas for decision records, gate results, pack manifests, project config, domain events, error codes, identifiers, and the ports in design section 4.
- [x] `@karigar/core`: `compileWorkflow`, `fold`, `evaluateConfidence`, `evaluatePolicy`, `acceptPlan`.
- [x] Pure rules M1 must enforce: non-delegable human decisions, and no execution below high confidence. Full retro agreement waits for Sprint 7.
- [x] Pure utilities: frozen clock, sequential ids, redaction of secret-shaped strings.
- [x] Catalog sections 3 through 10 for every M1 row, titles carrying `[UNIT-...]` or `[PROP-...]`.

Exit: `pr-fast` green. 100% line and branch on contracts and core. No CLI journey yet.

## Sprint 3. Foundation code and repository

M1 durability. Epic E03.

- [x] `@karigar/application` commands and queries in design section 5, except `ceremony` and `pinSkills`, which return a typed not-ready error until Sprint 7.
- [x] Command pipeline: authenticate when a gate or decision changes, refuse hot-swap, call core, persist state and outbox in one transaction, perform effects after commit, reconcile `unknown` before retry.
- [x] Dry-run stops after core and writes nothing.
- [x] `@karigar/storage-sqlite`: WAL, short transactions, leases, fencing, inbox, outbox, queue.
- [x] `@karigar/artifact-fs`: content-addressed bytes.
- [x] In-memory fakes implement the same port suite as the real adapters (`tests/contract/`).

Exit: application tests use fakes only. SQLite and artifact tests use a private temp directory per file. Crash-after-commit keeps the accepted aggregate.

## Sprint 4. Local slice: worker, gates, hosts

M1 vertical slice. Epics E02, E04, E06, E07. This is the 0.1 demo.

- [x] `@karigar/runtime-mock`, `@karigar/gate-command`, in-process `@karigar/worker`, `@karigar/integration-local`.
- [x] `@karigar/cli` composition root and `@karigar/sdk` `createKarigar(deps)`.
- [x] Minimal `@karigar/team-default` and `@karigar/workflows` for plan, implement, independent review, and command gates.
- [x] Pack validation rejects `FX-WEAKEN-GATE`, cycles, and unknown roles.
- [x] Worktrees, ownership paths, and exact candidate SHA. A lying test summary fails the gate (`INT-GATE-LYING`, AT-06).
- [x] `E2E-M1-DEMO` on the mock runtime: `FX-R1-FAILING-TEST`, one unmerged pull request, medium confidence opens one human question.
- [x] Read-only capability probes for the three real runtimes, recorded in `docs/architecture/capability-matrix.md`.

Exit: the scripted demo path is green on mock. Security negatives that do not need ClickUp are green.

## Sprint 5. M1 QA and UAT

First ship bar. The only new product surface is the one real runtime the capability matrix selects.

- [x] Nightly lane runs `MUT-CORE-FOLD` and `CHAOS-KILL-MID-PR`. Stryker is not installed, so this is a fold regression guard rather than a mutant kill.
- [x] Opt-in probes for Codex, Cursor Agent CLI, and Claude Code. A missing install is `blocked` with `failureClass: capability`, and none of those adapters is marked shipped.
- [x] Human scripts signed by the roles in the UAT plan: `UAT-SETUP`, `UAT-M1-GOAL`, `UAT-M1-ASK`, `UAT-M1-TAKEOVER`.
- [x] Evidence under `tests/uat/evidence/m1/`. The human wrote accepted on 21 December 2026.

Exit: the M1 catalog checklist is green, and each M1 script is accepted or filed as a defect with requirement ids. Sprint 6 waits while a safety oracle is rejected.

## Sprint 6. Integrations layer and M2 UAT

ClickUp, GitHub, and GitLab. Core does not import their SDKs.

- [x] Contract suites against fakes. UAT-M2-INTAKE used disposable ClickUp list karigar-uat-m2-disposable. A delete was requested after sign-off and the list was still readable. GitHub and GitLab were not a second live tenant beyond fixture pull request 6.
- [x] Idempotent intake, duplicate webhook, crash replay.
- [x] A ClickUp Done status does not pass a failed gate.
- [x] Protected branch and failing CI block merge.
- [x] Human scripts: `UAT-M2-INTAKE`, `UAT-M2-NO-SHIP`, `UAT-SETUP`.

Exit: one fixture run through ClickUp on both SCMs, no duplicate tasks, production still refused.

## Sprint 7. Team layer and M3 UAT

Scrum cadence on the same core. Specialist role narratives are pack data.

- [x] `pinSkills` uses retro agreement, a passing eval, and high confidence. Hot-swap still returns `hot_swap`. Sprint SPR-1 stores the six ceremony records for the signed run.
- [x] `@karigar/team-default` and `@karigar/workflows` cover the risk-based lifecycle.
- [x] `pinSkills` and `ceremony` become real commands.
- [x] Attendance proof uses `FX-ATTENDANCE-SYNTH` only.
- [x] Human scripts: `UAT-M3-ATTENDANCE` (REQ-01 through REQ-05), `UAT-M3-SPRINT`, `UAT-SETUP`.

Exit: six ceremony records or an explicit paused reason. The next sprint receives a pin only after agreement, high confidence, and a passing eval. The active run keeps its old pin. Human UAT is signed on the candidate hash.

## Sprint 8. Release layer and M4 UAT

- [x] Budget, routing, retention, and the ceremony schedule while a worker is running.
- [x] Staging double: an unknown deploy outcome blocks a repeat.
- [x] Smoke results attach to a deployment id. Rollback restores the previous artifact id.
- [x] A production request without the named approver is refused.
- [x] Human scripts: `UAT-M4-RELEASE`, `UAT-SETUP`.

Exit: staging release and rollback demo. High confidence does not replace the production approver.

## Sprint 9. Scale, plugins, and M5 UAT

- [x] `@karigar/storage-postgres` and `@karigar/artifact-s3` pass a port-shaped suite through an injected query function and an injected object client. A live Postgres or S3 service is not started.
- [x] The worker package runs as its own process and passes the same lease suite.
- [x] A fake fourth runtime passes the published conformance suite with no core diff (`UAT-M5-PLUGIN`, AT-19, AT-24).
- [x] Human script: `UAT-M5-PLUGIN`, plus `UAT-SETUP`.
- [ ] HTTP server and web client stay out unless you pull them forward.

Exit: plugin demo, distributed failure test, scale test of 100 synthetic tasks, and human acceptance of `UAT-M5-PLUGIN`.

## Kept out of this program

- ClickUp, GitHub, ceremonies, and Postgres inside Sprint 0 through Sprint 4.
- Deleting a failing-path test to make a demo green.
- Treating model quality parity, a simulator appendix, or a ClickUp Done status as UAT.
- Publishing packages, or calling a billable model from the default CI lanes.

## How to update the tracker

1. Change the status word in the checklist at the top of this file.
2. Set the same `status` on that sprint in `SPRINTS` inside the canvas file linked above.
3. When a human accepts a milestone, set that milestone row to `accepted` here and in `MILESTONES` in the canvas.
4. When you confirm an open decision, change `assumed` to `confirmed` here and in `DECISIONS` in the canvas.
