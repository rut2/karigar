# Karigar modular design

| Field | Value |
|---|---|
| Status | Design baseline |
| Date | 19 December 2026 |
| Follows | [Karigar PRD](../prd/Karigar-PRD.md) version 1.1 |
| Distribution now | npm packages, composed by the CLI and the TypeScript SDK |
| Distribution later | The same packages, composed by an HTTP server and a static web client |

This document defines module boundaries. It does not scaffold packages and it does not change product rules. The confidence gate, the Scrum cadence, and the human-only decisions for production, security acceptance, risk-tier downgrade, genuine UAT, and governance stay as specified in the PRD.

## 1. Design goals

Karigar is a set of small modules that a caller can reuse without taking the whole product.

- Reusable: agents, skills, workflows, gates, and the engine are separate packages. A consumer installs only the packages it calls.
- Host-neutral: the CLI is the first host. A web application is a later host over the same application service. Embedding the SDK in another process is a third host.
- Scalable: local mode is one process and SQLite. Hosted mode adds stateless workers and a swappable store. The domain model does not change between them.
- Fast: the decision path is an in-memory fold plus one short store transaction. Model processes start only for `llm` tasks.
- Cost-effective: accepted work is content-addressed and is not billed again. Command gates and human gates do not call a model. CI uses the mock runtime.
- Flexible: a new role, skill, workflow, runtime, or project-management tool is a new package or folder. The scheduler and the confidence gate stay put.

## 2. Shape

One application service. Many hosts. Hosts translate input into commands and queries. They do not own gates, sprints, or confidence rules.

```mermaid
flowchart TB
  cli[cli host]
  web[future web host]
  sdk[sdk embed]
  cli --> app[application service]
  web --> app
  sdk --> app
  app --> core[core pure rules]
  app --> ports[ports]
  ports --> sqlite[sqlite adapter]
  ports --> runtime[runtime adapters]
  ports --> packs[team and workflow packs]
  core --> contracts[contracts and schemas]
  packs --> contracts
```

### 2.1 Dependency rule

| Layer | May import | Must not import |
|---|---|---|
| `@karigar/contracts` | Nothing from Karigar | Core, application, adapters, hosts |
| Content packs (`team-default`, `workflows`, project `.karigar/`) | Contract schema ids, by name only | Core, application, adapters, hosts |
| `@karigar/core` | `@karigar/contracts` | Filesystem, network, clocks, vendor SDKs, adapters, hosts |
| `@karigar/application` | Contracts, core, port interfaces | SQLite, ClickUp, GitHub, Codex, Claude, Cursor, HTTP frameworks |
| Adapters | Contracts and the port they implement | Other adapters, hosts, UI |
| Hosts (`cli`, `sdk`, future `server`) | Application plus the adapters they wire | Each other |

A web UI, when it exists, calls the HTTP host. It contains no gate, sprint, confidence, or skill-pin logic.

Core is pure: given state and a command, it returns the next state and the side effects to perform. Application performs those side effects through ports, then folds the results back through core. Adapters are the only modules that touch disk, processes, or the network.

## 3. Package map

Publish each module as its own npm package so a consumer can depend on a slice. Package names below are the proposed public names. Confirm the `@karigar` scope before publish.

### 3.1 Publish for the first milestone

| Package | Responsibility | Public exports |
|---|---|---|
| `@karigar/contracts` | Versioned schemas, domain events, error codes, identifiers, port interfaces | Zod or JSON Schema, TypeScript types, event names, error taxonomy |
| `@karigar/core` | DAG compile, state machine, policy, confidence gate, planner acceptance, ceremony agreement, skill-pin rules | `compileWorkflow`, `fold`, `evaluateConfidence`, `evaluatePolicy`, `acceptPlan`, `evaluateRetro`, pure reducers |
| `@karigar/application` | Use cases shared by every host | Command and query functions in section 5 |
| `@karigar/team-default` | Default role manifests, `SKILL.md` files, ceremony templates | Pack manifest and files. No runtime code. |
| `@karigar/workflows` | Default workflow YAML, including feature, bug, and ceremony templates | Pack manifest and files. No runtime code. |
| `@karigar/cli` | Terminal host, local composition root | `karigar` binary |
| `@karigar/sdk` | Programmatic host for scripts and other Node services | `createKarigar(deps)` returning the application surface |

### 3.2 Optional adapters

Each adapter is its own package. Hosts declare the ones they wire. Unused adapters are not installed.

| Package | Port | Notes |
|---|---|---|
| `@karigar/storage-sqlite` | State store and queue | Single-host. WAL. Short transactions. |
| `@karigar/artifact-fs` | Artifact store | Content-addressed files. |
| `@karigar/runtime-mock` | Runtime | Deterministic fixtures. CI default. |
| `@karigar/runtime-codex` | Runtime | Headless Codex. |
| `@karigar/runtime-cursor` | Runtime | Headless Cursor Agent CLI. |
| `@karigar/runtime-claude-code` | Runtime | Headless Claude Code. |
| `@karigar/integration-local` | Integration broker | File and markdown backlog. M0 and M1 human surface. |
| `@karigar/integration-clickup` | Integration broker | From the ClickUp milestone. |
| `@karigar/integration-github` | Integration broker | Pull requests, checks, protection. |
| `@karigar/integration-gitlab` | Integration broker | Merge requests and pipelines. |
| `@karigar/gate-command` | Gate runner | Runs project-native commands. Exit code is the evidence. |
| `@karigar/worker` | Worker process | Lease, workspace, runtime launch, artifact capture. |

M1 wires mock plus one real runtime. The other runtime packages exist as boundaries and are productized after the capability matrix.

### 3.3 Designed now, implemented later

| Package | When | Responsibility |
|---|---|---|
| `@karigar/server` | Local board | HTTP and SSE over the application service. Binds to 127.0.0.1. The actor is the OS user who started the process. |
| `@karigar/web` | Local board | Static client of that API. The server reads the built files. It does not import this package. |
| `@karigar/storage-postgres` | Distributed milestone (M5) | Same state-store port. |
| `@karigar/artifact-s3` | Distributed milestone (M5) | Same artifact-store port. |

No Kubernetes, Redis, or hosted dashboard in the first host. Add one only when a measured bottleneck requires it.

## 4. Ports

Ports live in `@karigar/contracts`. Adapters implement them. Core never sees a concrete adapter.

| Port | Responsibility | First adapter | Later adapter |
|---|---|---|---|
| `Clock` | Time source for leases, expiry, and ceremony schedules | System clock in the host | Frozen clock in tests |
| `IdGenerator` | Run, task, attempt, decision, and event ids | ULID | Same |
| `StateStore` | Transactional aggregates, inbox, outbox, leases | SQLite WAL | Postgres |
| `ArtifactStore` | Immutable bytes by hash | Local filesystem | S3-compatible object storage |
| `Queue` | Ready work, retry, dead letter | SQLite table in the state store | Same port, Postgres-backed |
| `Runtime` | Probe, execute, events, cancel, reconcile | Mock, then one real CLI | Codex, Cursor, Claude Code |
| `GateRunner` | Run a command gate outside the model | `gate-command` | Scanner plugins |
| `SecretBroker` | Resolve a credential ref into an ephemeral value | Environment and OS store | Vault or cloud secret manager |
| `IntegrationBroker` | PM and SCM side effects, reconcile, normalize webhooks | Local files | ClickUp, GitHub, GitLab |

Port rules:

- Methods accept and return contract types.
- Side effects carry an idempotency key: `action + external system + logical entity + expected version`.
- A port reports `unknown` when the outcome is ambiguous. It does not guess success.
- Secrets cross the broker as handles. They are not fields on contract objects that get logged or stored.
- The runtime port refuses interactive stdin. A process waiting for a human fails the attempt.

The worker is a composition of these ports, not a second domain. Local mode runs it in-process. Hosted mode runs the same package as a separate process. Workers are stateless: they take a lease, do the attempt, upload artifacts, and emit normalized events.

## 5. Application surface

`@karigar/application` is the only business API. The CLI, the SDK, and the future server expose it. They add transport and actor authentication. They do not reimplement rules.

### 5.1 Commands

| Command | Effect |
|---|---|
| `init` | Write a project pack skeleton and capture a brownfield baseline. |
| `validate` | Compile config, workflows, and packs. No side effects. |
| `run` | Create a run from a requirement and a workflow id. Pin skills and policy for that run. |
| `pause` / `resume` / `cancel` | Engine transitions. Cancel reconciles external processes before cleanup. |
| `retry` | New attempt after reconciliation. Reuses accepted artifact hashes. |
| `approve` / `reject` | Human gate decision bound to an artifact hash and an authenticated actor. |
| `answer` | Human answer to a `waiting_human` decision. The decision id is the engine key. Optional text is stored on the run and does not pass a gate. |
| `ceremony` | Record a ceremony, participant positions, and any skill proposal. |
| `pinSkills` | Apply an ordinary skill pin for the next sprint when agreement, confidence, and eval pass. |
| `queueRequirement` | Append one requirement to the sprint backlog. It does not start a run. A stored sprint with no list reads as an empty list. |
| `setBudget` | Write only `currency`, `maxKnownCost`, and `unknownCostPolicy: pause-before-new-task`. An optional `roleId` stores that role's limit. It cannot change `allowProductionDeployment` or the confidence rule. |
| `setWake` | Store a local wake interval in whole minutes, minimum 1. An optional `roleId` limits the tick to that role's queue. The server loop calls `wakeTick`. A tick never answers a human wait. |
| `setMission` | Store one mission sentence on the sprint. It does not start a run. |
| `assignRequirement` | Set the role on one queued requirement. An unknown role is refused. It does not add a role. |

`approve`, `reject`, `answer`, and `pinSkills` require an actor. Local mode uses the OS user plus a pinned approver list. The future server uses a session. A missing actor is an error in any shared environment.

### 5.2 Queries

| Query | Returns |
|---|---|
| `status` | Run or sprint state, blockers, and the next human wait. |
| `graph` | Stage graph with gate and confidence results. |
| `decisions` | Decision records, filterable by confidence. |
| `evidence` | Gate evidence and artifact refs for a candidate hash. |
| `sprint` | Mission, goal, backlog, ceremony records, skill pin, budgets, and wake. |
| `thread` | Requirement, status, decision ids, evidence hashes, and stored answers for one run. |
| `skillsPending` | Proposals that are blocked on agreement, confidence, eval, or a human. |

Queries are read-only. A query cannot change a gate or a pin.

### 5.3 Command pipeline

Every command follows the same pipeline:

1. Authenticate the actor when the command mutates a gate, a decision, or a pin.
2. Load the pinned config, workflow, and skill hashes. Refuse a hot-swap onto an active run.
3. Call core. Core returns the next state plus an effect list.
4. Persist state and the outbox in one transaction.
5. Perform external effects after commit, through ports, with the idempotency key.
6. Reconcile unknowns before a retry.

Dry-run stops after step 3 and persists nothing. It does not launch a billable model task.

## 6. Content packs

Agents, skills, and workflows are data. Any host can load the same files: the CLI, a future web server, a consumer repository, or another tool that understands the manifest.

### 6.1 Pack manifest

```yaml
schemaVersion: 1
kind: karigar.pack
id: team-default
version: 1.0.0
contents:
  roles: ./roles
  skills: ./skills
  workflows: ./workflows
  ceremonies: ./ceremonies
  policies: ./policies
```

A role file names its mission, inputs, outputs, task kinds, tool allowlist, skill ids, and the decision-record schema. A skill is a `SKILL.md` plus optional references and scripts. A workflow is the YAML DSL from the PRD. Ceremony templates are workflows of kind `human` and `llm` with a required `CeremonyRecord` output.

Scripts inside a skill are pinned by hash for the run. Loading a pack does not execute those scripts. The worker executes a script only when policy and the confidence gate allow that action.

### 6.2 Override order

Precedence matches the PRD: package defaults, then organization pack, then the project pack in `.karigar/`, then workflow or run overrides that policy still allows.

```text
@karigar/team-default
  then @karigar/workflows
  then an organization pack package or git pin
  then consumer-project/.karigar/
```

A lower layer may add a role, replace a skill body, or select a workflow. It may not weaken the confidence gate, skip a non-delegable human decision, or lower a risk tier. Unknown fields and hash mismatches fail validation.

The project pack is the unit a team customizes. It is also the unit another repository copies when it wants the same agents and workflows without installing the engine. The engine is optional at that point: the files remain valid Karigar packs.

### 6.3 What a third party reuses

| Need | Depend on | Do not depend on |
|---|---|---|
| Types and events in another service | `@karigar/contracts` | Core, CLI |
| Compile or simulate a workflow in a tool | `@karigar/contracts` and `@karigar/core` | SQLite, runtimes |
| Drive runs from a script | `@karigar/sdk` plus chosen adapters | CLI binary |
| Ship the default Scrum team | `@karigar/team-default` and `@karigar/workflows` | Hosts |
| Company-specific agents | A private pack folder or private package | A fork of core |
| Terminal use | `@karigar/cli` | Web |

Consumer repositories keep configuration, skill overrides, and knowledge under `.karigar/`. They do not vendor the engine. State, worktrees, and logs stay in gitignored `.karigar-local/`.

## 7. Local host and web host

### 7.1 Local composition (first ship)

```mermaid
flowchart LR
  cli[karigar CLI] --> app[application]
  app --> core[core]
  app --> sqlite[storage-sqlite]
  app --> fs[artifact-fs]
  app --> worker[worker in process]
  worker --> mock[runtime-mock]
  worker --> one[one real runtime]
  worker --> gate[gate-command]
  app --> local[integration-local]
```

The CLI process is the composition root. It constructs ports, calls `createKarigar`, and prints query results. The worker runs in-process with a concurrency cap. SQLite is the state store and the queue. The local integration writes markdown so the first milestone needs no ClickUp account.

This composition satisfies M1: one R1 requirement, decision records, the confidence gate, command gates, an opened pull request, and crash resume.

### 7.2 Web composition

```mermaid
flowchart LR
  ui[static web client] --> http[karigar server]
  http --> app[application]
  app --> core[core]
  app --> pg[storage-postgres]
  app --> obj[artifact-s3]
  workerProc[worker process] --> app
  http --> broker[integration adapters]
```

The local board ships this composition on SQLite, bound to `127.0.0.1`. The CLI spawns the server bin and does not import it. Postgres and object storage stay available as the same port shapes. They are not what the board starts.

`@karigar/server` is a thin HTTP and SSE adapter:

- `POST /commands/:name` maps to section 5.1. The body is the command input. The header carries the actor and the idempotency key.
- `GET /queries/:name` maps to section 5.2.
- `GET /events` sends the current run and sprint for that actor.
- Webhook ingress stays deferred. The local board does not open a listener.

`@karigar/web` renders status, the graph, decision reviews, ceremony records, and skill proposals. Forms submit commands. The browser does not compile workflows, score confidence, or pin skills. Those calls go to the server, which calls application, which calls core.

The same pack files are mounted or fetched by hash. Hosting them does not change the manifest.

### 7.3 What stays out of the UI

- Confidence rubric evaluation
- Gate pass and fail
- Retrospective adoption and skill pin
- Risk-tier changes
- Production, security, UAT, and governance decisions
- Secret values and runtime session tokens

The UI may display a decision record and collect an `answer`. The engine decides whether that answer unlocks work.

## 8. Scale, speed, and cost

| Concern | Choice | Module that owns it |
|---|---|---|
| Decision latency | In-memory fold. One transaction to commit state and outbox. | `core`, `application`, `storage-sqlite` |
| Model spend | Start a runtime only when task kind is `llm`. | `application`, `worker` |
| Role model | `resolveRoute` picks a catalog model and cost tier per role. Application stamps that route on the `llm` dispatch effect. A high tier is explicit. The default model is `low` or `standard`. | `core`, `application` |
| Repeat work | Artifact and context hashes. Accepted stages are not executed again after resume or runtime switch. | `core`, `artifact-fs` |
| Prompt size | Context bundle carries hashes and a path list. Large bodies stay in the artifact store. | `core`, `worker` |
| Local throughput | 1 to 4 concurrent tasks. SQLite WAL. In-process worker. | `cli`, `worker` |
| Later throughput | Stateless workers, leases, fencing, Postgres, object storage. Partition by project. | `server`, `storage-postgres`, `worker` |
| CI cost | Mock runtime and fixture packs. Real providers are opt-in. | `runtime-mock` |
| Idle cost | No always-on service required for local use. Ceremonies run only while a worker or schedule is active. | `cli`, `application` |
| Flexibility | New behavior arrives as a pack or an adapter. Core's public reducers stay stable. | packs, adapters |

Cache key for an `llm` attempt: workflow version, skill pin hashes, requirement revision, input artifact hashes, and role id. A matching accepted attempt is reused. A changed skill pin is a new key, which is why pins move on the next sprint and active runs keep the old pin.

Human waits are cheap: the task sits in `waiting_human` or `waiting_approval` with no model process attached. Expiry pauses the run. It does not approve.

## 9. Deferred on purpose

- A hosted dashboard, webhook ingress, and a general workflow designer.
- Live Postgres, live object storage, and multiple worker processes. The port doubles stay in the workspace. The local board uses SQLite.
- Extra PM and SCM providers beyond the PRD order.
- A general workflow engine product. M1 is an explicit state machine.
- Publishing every runtime adapter before one real adapter passes contract tests.

The port interfaces and the application command list above are the seam. Later packages implement that seam. They do not fork core.

## 10. Trace to the PRD

| PRD rule | Where this design enforces it |
|---|---|
| Principle 11, one Scrum team | Ceremony workflows live in the workflow pack. `ceremony` and `sprint` are application commands. Participant voting rules live in `core.evaluateRetro`. |
| Principle 12, high confidence or human review | `core.evaluateConfidence` runs in the command pipeline before any effect. Non-high confidence emits `HumanResponseRequired` and no model or integration effect. |
| Principle 13, improve from the retrospective | `pinSkills` calls `core.evaluateRetro` and the eval gate. Success writes a pin for the next sprint. Active runs keep their pin (`WF-15`). |
| WF-13 | Application drops side effects when confidence is missing, medium, or low, and opens one human review. |
| WF-14 | `StateStore` holds ceremony records, positions, and skill proposals. `pinSkills` refuses a pin that fails the agreement rule. |
| WF-15 | `run` copies the sprint skill pin onto the run. Later pin commands do not rewrite active runs. |
| Non-delegable human decisions | Core marks `humanRequired` for production, security acceptance, risk-tier downgrade, genuine UAT, and governance. High confidence does not clear that flag. |
| M1 | Packages in section 3.1 and 3.2, local composition, mock plus one runtime, confidence records. |
| M3 | Ceremony pack, retro agreement, next-sprint skill pin. Same core, additional workflows. |
| M5 | Server host, Postgres, object storage, external worker process. Same application surface. |

## 11. Implementation note

M0 may add the repository skeleton that matches this map. Until that milestone, this document is the boundary contract. A module that needs a new import across a forbidden edge changes this document first, in the same pull request.
