# Karigar

Karigar is a local-first engine for running a Scrum team of agents against a repository. One application service, many hosts. Core is a pure fold. Adapters are the only modules that touch disk, processes, or the network.

This repository is the implementation of [the delivery program](docs/plan/2026-12-21-delivery-program.md). Product rules stay in [the PRD](docs/prd/Karigar-PRD.md). Module boundaries stay in [the design](docs/architecture/design.md).

## Requirements

- Node 24 or newer (`engines.node` is `>=24`). This tree was created on Node 24.14.0.
- pnpm 11.1.3 (`packageManager` in `package.json`).

```bash
pnpm install
pnpm test
pnpm typecheck
```

`pnpm test` is the `pr-fast` lane. `pnpm test:integration` is the `pr-integration` lane. Nightly mutation and opt-in provider checks are GitHub workflows that do not run on push.

## Packages

Installable workspace members:

| Package | Role |
|---|---|
| `@karigar/contracts` | Schemas, events, error codes, port types |
| `@karigar/core` | Pure workflow compile, fold, confidence, and policy |
| `@karigar/application` | Commands and queries shared by every host |
| `@karigar/team-default` | Default role and ceremony pack |
| `@karigar/workflows` | Default workflow pack |
| `@karigar/cli` | Terminal host and local composition root |
| `@karigar/sdk` | `createKarigar(deps)` for scripts |
| `@karigar/storage-sqlite` | State store and queue |
| `@karigar/artifact-fs` | Content-addressed files |
| `@karigar/runtime-mock` | Deterministic runtime used by CI |
| `@karigar/runtime-codex` | Headless Codex |
| `@karigar/runtime-cursor` | Headless Cursor Agent CLI |
| `@karigar/runtime-claude-code` | Headless Claude Code |
| `@karigar/integration-local` | File and markdown backlog |
| `@karigar/integration-clickup` | ClickUp, from M2 |
| `@karigar/integration-github` | GitHub pull requests and checks |
| `@karigar/integration-gitlab` | GitLab merge requests and pipelines |
| `@karigar/gate-command` | Command gates |
| `@karigar/worker` | Lease, workspace, runtime launch |

Named and not installed yet: `@karigar/storage-postgres`, `@karigar/artifact-s3`, `@karigar/server`, `@karigar/web`. See [ADR 0001](docs/architecture/adr/0001-single-host-state-machine.md).

## Local state

Runtime state, worktrees, and logs belong in `.karigar-local/`, which is gitignored. Do not commit secrets or provider credentials.

`node packages/cli/src/main.ts doctor --json --provider all` is read-only. A missing real provider is a diagnosis. The mock runtime still runs. M0 stays open until a person accepts `UAT-SETUP` or writes the limitation in `tests/uat/evidence/m0/`.
