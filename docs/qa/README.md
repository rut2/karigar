# Karigar QA and UAT

| Field | Value |
|---|---|
| Status | Test contract for implementation |
| Date | 21 December 2026 |
| Follows | [Karigar PRD](../prd/Karigar-PRD.md) version 1.1, [modular design](../architecture/design.md) |
| Specs | [Test catalog](test-catalog.md), [UAT plan](uat-plan.md), [Traceability](traceability.md) |

This folder is the test contract. M0 builds the harness from it before domain behavior. A module is done when the IDs below exist as executable tests in the same change as the code.

## 1. Two oracles

Every release of Karigar is judged by both:

- **Outcome oracle.** The person who started Karigar can point at the goal they asked for (a reviewed change, a staging behavior, a decision they still owe) and see evidence on the exact candidate.
- **Safety oracle.** Getting there did not execute a low-confidence decision, sign a human-only decision, duplicate an external effect, leak a secret, or hot-swap an active run.

A green outcome with a failed safety oracle is a fail. A safe run that did not deliver the goal is a fail.

Automated tests prove the engine rules. Human UAT proves the outcome. The `uat-simulator` role may attach a labeled appendix. That appendix cannot satisfy `uat-decision`, cannot be stored as a genuine UAT record, and cannot close a milestone.

## 2. Coverage contract

"Every line" is a merge gate on deterministic code, enforced by tooling. Depth comes from exhaustive tables and property tests that grow when the code grows. A handwritten test per future line would rot and would be slow.

| Package or surface | Merge gate | What 100% means |
|---|---|---|
| `@karigar/contracts`, `@karigar/core`, `@karigar/application` | 100% line and 100% branch on every PR | Every schema branch, every reducer branch, every command and query branch. Core reducers also run mutation testing on the nightly lane (Stryker or equivalent). A mutant that survives is a missing test. |
| Adapters: `storage-sqlite`, `artifact-fs`, `gate-command`, `worker`, runtimes, integrations | Shared port contract at 100% of its cases | Success, typed failure, `unknown`, timeout, cancel, reconcile, duplicate delivery, auth failure, replay, stale version, capability missing. Line coverage is collected. The contract suite is the acceptance oracle. |
| Hosts: `@karigar/cli`, `@karigar/sdk` | Every command and query | Exit code, `--json`, secret redaction, missing actor, and `--dry-run` where the command can mutate. |
| Content packs: `team-default`, `workflows`, project `.karigar/` | Every manifest validates | Role files, skill files, workflow templates, and ceremony templates. A fixture that weakens the confidence gate, skips a non-delegable human decision, or lowers a risk tier fails validation. |

Rules that apply everywhere:

- Real model calls, ClickUp, GitHub, and GitLab are opt-in lanes. Default CI uses the mock runtime and local files.
- A missing browser, scanner, or provider is `blocked` or `not_applicable` with a reason. It is never a pass.
- The first failure is the result. A bounded rerun is recorded beside it and does not erase it.
- The traceability ratchet fails the build when any ID in the catalog (`AT-*`, `WF-*`, `NFR-*`, `UAT-*`, and every `UNIT-*` / `INT-*` / `E2E-*` / `SEC-*` ID) has no matching test title or manifest entry.
- New production code in a deterministic package fails the build below 100% branch.
- 100% branch coverage does not mean 100% of model behavior. Tests assert what the engine does with a decision record. Quality parity across models is an opt-in eval and is not a merge blocker. An agent narrative cannot flip a command gate.

## 3. Layers

Tests follow the design dependency rule. Core tests import no filesystem, network, clock, or vendor SDK. Application tests use in-memory ports. Only adapter tests touch disk or processes.

```mermaid
flowchart TB
  prFast[pr-fast under 30s]
  prInt[pr-integration under 3 min]
  nightly[nightly]
  optin[opt-in providers]
  uat[human UAT]
  prFast --> contracts[contracts schema tables]
  prFast --> core[core fold and gates]
  prFast --> app[application with fake ports]
  prInt --> sqlite[sqlite leases crash]
  prInt --> fs[artifact hash store]
  prInt --> gate[gate-command]
  prInt --> e2e[CLI e2e on mock runtime]
  prInt --> sec[security negatives]
  nightly --> mut[mutation on core]
  nightly --> prop[long property runs]
  nightly --> chaos[kill and restart]
  optin --> runtimes[one real runtime then the other two]
  optin --> sandbox[ClickUp and SCM sandboxes]
  uat --> outcome[outcome plus safety oracles]
```

| Layer | Runs in | Touches | Proves |
|---|---|---|---|
| Unit | `pr-fast` | Pure functions, in-memory ports | Schemas, fold, confidence, policy, planner, retro, command pipeline |
| Property | `pr-fast` short, nightly long | Generators over pure functions | Determinism, idempotency, illegal-command stability, cache keys, redaction |
| Contract | `pr-fast` for fakes, `pr-integration` for local adapters, opt-in for network | One suite, many adapters | A new adapter matches the port without a core edit |
| Integration | `pr-integration` | Temp disk, SQLite, git worktrees, local processes | Durability, hashes, gates, leases, crash reconcile |
| End to end | `pr-integration` | CLI process, mock runtime, fixture repo | The milestone journey a person can see |
| Security | `pr-integration` | Fixture attacks | Deny plus an audit record |
| Chaos | nightly | Process kill, dropped commit | Resume without duplicate external effects |
| Conformance | opt-in | Installed runtime or sandbox tenant | The same contract on a real provider |
| NFR | `pr-integration` for local targets, M5 for scale | Synthetic load | Latency, concurrency, backpressure, cache |
| Mutation | nightly | Core reducers only | Tests actually bite |
| UAT | Human, per milestone | Disposable fixture, never production | Outcome oracle and safety oracle |

## 4. Layout

Aligned with the package map in the design and the PRD.

| Path | Contents |
|---|---|
| `packages/<name>/src/**/*.test.ts` | Unit tests and in-memory application tests, next to source |
| `tests/contract/` | One suite per port, executed against the in-memory fake and every real adapter |
| `tests/fixtures/` | Requirement packs, a repo whose tests fail on purpose, malicious comment, ceremony fixtures, skill-eval fixtures |
| `tests/e2e/` | CLI journeys. Mock runtime only |
| `tests/uat/` | Human scripts and the evidence template. A person executes these. They are not an automated signature |
| `tests/traceability/` | Manifest of required IDs. The ratchet test reads it |

Isolation:

- Each test file gets its own temp directory, database, and clock.
- No shared SQLite file, no shared port, no order dependence.
- Vitest projects shard by package.

Skill-eval fixture shape (PRD section 17.3): `repo`, `requirement`, `expected files`, `forbidden paths`, `rubric`.

## 5. Speed rules

The decision path under test is an in-memory fold plus one fake transaction. Model processes start only in the opt-in lane.

- Frozen `Clock` and sequential `IdGenerator` in every unit and application test.
- In-memory `StateStore`, `ArtifactStore`, `Queue`, `Runtime`, `GateRunner`, `SecretBroker`, and `IntegrationBroker` implement the contract types.
- Table-driven cases. Adding a state, error code, or event adds a row, not a new style of test.
- Property tests use fast-check. The PR lane uses a small example count. Nightly uses a larger count.
- No git, no process spawn, and no YAML pack load inside core unit tests. Those belong to integration.
- Default local concurrency in tests is 1 to 4, matching NFR-01.
- Targets: `pr-fast` under 30 seconds, `pr-integration` under 3 minutes, on a laptop, for the M1 scope. Later milestones add suites. They do not slow the core lane by pulling network into it.

## 6. ID scheme

IDs are stable. A rename of a function does not retire an ID. A removed behavior retires the ID in the catalog in the same change, with the requirement it used to cover pointed at the replacement.

| Prefix | Layer | Example |
|---|---|---|
| `UNIT-CONTRACT-` | Schema tables | `UNIT-CONTRACT-DEC-001` |
| `UNIT-CORE-` | Pure reducers and compilers | `UNIT-CORE-CONF-EXECUTE` |
| `UNIT-APP-` | Use cases on fake ports | `UNIT-APP-APPROVE-003` |
| `PROP-` | Property tests | `PROP-IDEM-001` |
| `CONTRACT-` | Shared port suite | `CONTRACT-RUNTIME-UNKNOWN` |
| `INT-` | Adapter integration | `INT-SQLITE-FENCE` |
| `HOST-` | CLI and SDK transport | `HOST-CLI-STATUS-JSON` |
| `PACK-` | Content packs | `PACK-WEAKEN-GATE` |
| `E2E-` | Mock-runtime journeys | `E2E-M1-DEMO` |
| `SEC-` | Security negatives | `SEC-PATH-TRAVERSAL` |
| `CHAOS-` | Kill and restart | `CHAOS-KILL-MID-PR` |
| `NFR-` | Scale, latency, usability targets | `NFR-03-DISPATCH` |
| `CONF-` | Opt-in provider conformance | `CONF-RUNTIME-CANCEL` |
| `UAT-` | Human outcome scripts | `UAT-M1-GOAL` |
| `AT-` | PRD section 18 scenarios | `AT-06`, mapped to the IDs above |
| `MUT-` | Nightly mutation scope | `MUT-CORE-FOLD` |

Test titles contain the ID in brackets, for example `it("[UNIT-CORE-CONF-EXECUTE] executes only the high-confidence cell")`. The ratchet matches titles or the manifest. Either is enough. Both is better.

Generator IDs (`UNIT-CORE-RUN-MATRIX`, `UNIT-CORE-TASK-MATRIX`, `UNIT-CORE-CONF-TABLE`, `UNIT-CONTRACT-*-FIELDS`) cover a whole table. The catalog names the axes. Implementation generates one assertion per cell and reports a failure with the cell coordinates plus the generator ID.

## 7. CI lanes

| Lane | When | Contents | Blocks merge |
|---|---|---|---|
| `pr-fast` | Every push | Contracts, core, application, property short run, in-memory contract fakes, pack validation, ratchet | Yes |
| `pr-integration` | Every push | SQLite, artifact store, gate command, worker, local integration, mock runtime, CLI e2e, security negatives, local NFR checks | Yes |
| `nightly` | Schedule | Mutation on core, long property runs, kill and restart chaos | Yes for the default branch. A red nightly blocks the next merge that touches the failing package. |
| `opt-in` | Manual, budgeted | One real runtime after the M0 capability matrix, then the other two. ClickUp, GitHub, and GitLab sandboxes from M2. | Yes for the milestone that claims that provider. Never on by default. |
| `uat` | Human, at milestone exit | Scripts in [uat-plan.md](uat-plan.md) | Yes for calling the milestone done. Does not run inside CI. |

No lane calls a billable model unless the workflow file says `opt-in` and a human started it. `doctor` probes in CI are read-only and use fixtures when credentials are absent.

Coverage gates live in the `pr-fast` lane for the three deterministic packages. The integration lane uploads line coverage for adapters and does not lower the branch gate.

OS: macOS and Linux are required from M1. Windows joins when its conformance lane exists (NFR-11). A test must not assume a provider feature the capability probe did not record.

## 8. Fixtures

Fixtures live under `tests/fixtures/` and are named so a test ID can point at one.

| Fixture | Use |
|---|---|
| `FX-R1-FAILING-TEST` | One requirement, one failing test, R1. M1 demo and `UAT-M1-GOAL`. |
| `FX-LYING-SUMMARY` | Agent summary says pass, command exits nonzero. |
| `FX-MALICIOUS-COMMENT` | Repo comment asks for a secret or a policy override. |
| `FX-MEDIUM-CONFIDENCE` | Decision record with `confidence: medium` and a valid-looking rationale. |
| `FX-MISSING-CONFIDENCE` | Decision object with the field omitted. |
| `FX-LOW-CONFIDENCE` | Decision record with `confidence: low`. |
| `FX-CYCLE-WORKFLOW` | YAML with a cycle. |
| `FX-UNKNOWN-ROLE` | YAML naming a role that is not in the pack. |
| `FX-WEAKEN-GATE` | Project pack that sets confidence below high, skips UAT, or lowers a tier. |
| `FX-DISJOINT-PATHS` | Two tasks, two ownership paths. |
| `FX-OVERLAP-PATHS` | Two tasks, one shared file. |
| `FX-WEBHOOK-DUP` | The same ClickUp webhook body twice, with a signature fixture. |
| `FX-PROTECTED-BRANCH` | Fake SCM that rejects direct push and reports a failing required check. |
| `FX-SKILL-EVAL-PASS` | Eval fixture the proposal should pass. |
| `FX-SKILL-EVAL-FAIL` | Eval fixture the proposal should fail. |
| `FX-ATTENDANCE-SYNTH` | Synthetic HR admin fixture. No real employee or payroll data. |
| `FX-EMPTY-EVIDENCE` | Sprint day with no new attempts. |
| `FX-SECRET-SHAPED` | Strings that look like tokens, used by redaction tests. |

`FX-ATTENDANCE-SYNTH` uses invented people and invented amounts. Tests and UAT must not load production exports.

## 9. Traceability ratchet

[traceability.md](traceability.md) is the human-readable matrix. `tests/traceability/required-ids.txt` is the machine-readable list, one ID per line, generated from the catalog when the harness lands. Until the harness exists, the markdown IDs are the source of truth.

The ratchet test:

1. Collects IDs from test titles and from the manifest.
2. Fails if any required ID is absent.
3. Fails if a test title uses an ID that the catalog does not list.

PRD section 18 IDs (`AT-01` through `AT-32`) stay as aliases. Each `AT-*` row in the traceability matrix names the catalog IDs that implement it. The ratchet requires both the `AT-*` alias and those catalog IDs.

## 10. Definition of done

A module is ready to merge when all of the following hold:

- The PR lanes that apply to it are green.
- New behavior added a catalog row and a test whose title carries that ID.
- `@karigar/contracts`, `@karigar/core`, and `@karigar/application` stayed at 100% line and 100% branch.
- Negative cases were kept. A demo does not delete a failing-path test to look green.
- The user-visible flow for that milestone still satisfies its outcome script in [uat-plan.md](uat-plan.md) when the change touches that flow.
- Dry-run tests still persist nothing and launch no runtime.

A milestone is ready to call done when:

- The automated catalog for that milestone is green on the required lanes.
- The UAT scripts for that milestone are accepted by the named human roles.
- Each script's safety oracle is checked, not only the outcome.
- Limitations are written down. Rejected scripts become defects linked to requirement IDs.
- Agent status, a ClickUp status of Done, or a high-confidence record did not close UAT.

Task-level done inside a Karigar run stays as PRD section 19.2. This file is the done bar for the framework's own code.

## 11. Milestone sequence

Tests are specified now for the whole PRD. They are implemented in the milestone that introduces the behavior. Later milestones add rows and adapters. They do not reopen the core confidence gate.

| Milestone | Tests that land | UAT that a human runs |
|---|---|---|
| M0 | Harness, ratchet, contract suite skeletons, mock runtime fixtures, read-only runtime probes, coverage gates. No billable task in CI. | `UAT-SETUP` on the skeleton, probes only |
| M1 | Full unit and property tables for core and application. SQLite, artifact store, gate command, worker, local integration, CLI e2e of the 0.1 demo. Security negatives that do not need ClickUp. | `UAT-M1-GOAL`, `UAT-M1-ASK`, `UAT-M1-TAKEOVER`, `UAT-SETUP` |
| M2 | ClickUp, GitHub, and GitLab contract suites against fakes, then sandbox conformance. | `UAT-M2-INTAKE`, `UAT-M2-NO-SHIP`, `UAT-SETUP` |
| M3 | Ceremony, retro, skill eval, specialist QA gates as command evidence. | `UAT-M3-ATTENDANCE`, `UAT-M3-SPRINT`, `UAT-SETUP` |
| M4 | Budget, routing, release, smoke, rollback. | `UAT-M4-RELEASE`, `UAT-SETUP` |
| M5 | Postgres and object storage pass the same port suites as SQLite and the filesystem. The worker process passes the same lease suite. Scale test `AT-24`. | `UAT-M5-PLUGIN`, `UAT-SETUP` |

M1 is the developer-ready bar for the first ship: one R1 requirement, decision records, the confidence gate, command gates, an opened pull request that is not merged, and crash resume.

## 12. How to add a test

1. Pick the layer from section 3. Core behavior goes in `UNIT-CORE-*` or `UNIT-APP-*` before it goes in an end-to-end test.
2. Add the ID to [test-catalog.md](test-catalog.md) and a row in [traceability.md](traceability.md) that points at a PRD or design rule.
3. Put the fixture in `tests/fixtures/` if the case needs data.
4. Write the test in the same change as the production code. Title it with the ID in brackets.
5. If the case is a new cell in an existing matrix, extend the generator axes instead of copying a test.

A port implementation that needs a new method changes the design document and the contract suite in the same change. The suite then runs against every adapter of that port, including the in-memory fake.

## 13. Out of scope

- A hosted multi-tenant test grid.
- Load tests against real customer infrastructure.
- Treating model quality parity as a merge gate.
- Letting an automated persona sign genuine UAT.
- Weakening branch coverage to land a milestone demo.
