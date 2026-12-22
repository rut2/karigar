# Karigar

A karigar is a craftsperson. This one keeps a small team of agents on a repository. It writes down every decision, asks you when it is not sure, and will not send anything to production on its own.

You install one command. It runs on your machine. Your code stays in your repo. Karigar keeps its notes beside that repo, in a folder you do not commit.

## Start here

You need Node 24 or newer.

Install version 0.1.0. The npm `latest` tag may still point at a placeholder named `0.0.0-stage`, so pin the version:

```bash
npm install -D @rut2prajapati/karigar@0.1.0
npx karigar doctor
npx karigar init
npx karigar run
npx karigar status
```

Package page: [@rut2prajapati/karigar](https://www.npmjs.com/package/@rut2prajapati/karigar).

### What those four commands do

`doctor` looks at this computer. It checks Node and git, and it notices whether Codex, the Cursor Agent CLI, or Claude are installed. A missing tool is a note. Doctor still finishes. Those tools are only detected. This version does not call them to write code.

`init` writes `.karigar/pack.yaml` in the current directory. That file names the pack for this project. It does not change your source files.

`run` plays a built-in practice job, the R1 fixture, with a mock runtime. It saves the result in `.karigar-local/`. It does not implement a feature in your app. Leave `KARIGAR_GITHUB_REPO` unset unless you mean to publish that practice pull request to a GitHub repository.

`status` prints the saved run: what it is waiting on, the candidate SHA, and whether anything was merged.

Add this to `.gitignore` in the repo where you run Karigar:

```
.karigar-local/
```

Do not commit secrets or provider tokens. Karigar does not need them for `doctor`, `init`, or `run`.

## More commands

Run these from the same directory after `run`. They read and update `.karigar-local/`.

| Command | What you get |
|---|---|
| `karigar answer --decision DEC-medium --revision <sha>` | Records one human answer for that decision and that SHA. A second answer is refused. A different SHA is refused as stale. |
| `karigar pause` | Pauses the same run. Accepted work stays put. |
| `karigar resume` | Returns to the state from before the pause. It does not repeat an accepted stage. |
| `karigar graph` | Shows the plan stage and the implement stage, with the same hashes. |
| `karigar evidence` | Shows the gate result and artifact refs for the candidate SHA. |
| `karigar retry` | Reconciles the same pull request. It does not open a second one. |
| `karigar release --candidate <sha>` | Reads the QA result, then refuses a production deploy. |
| `karigar production --candidate <sha>` | Refuses production again, even when confidence is high. |
| `karigar sprint` | Prints the sprint record: ceremony ids, the empty daily scrum, and both skill pins. |
| `karigar pin --proposal agree` | Pins the next sprint only when everyone who worked agrees, confidence is high, and the eval passes. `object` and `governance` wait for a person. |
| `karigar attendance grace --actor synthetic-admin --minutes 10` | Saves a grace period on the synthetic attendance fixture. |
| `karigar attendance preview --actor synthetic-admin` | Shows a deduction. Stored payroll hours stay the same. |
| `karigar attendance round` | Prints the timezone and rounding example from the fixture. |
| `karigar attendance policy --actor <name>` | An admin can read the policy. Anyone else is refused. |
| `karigar attendance audit` | Shows the change and how to roll it back. |
| `karigar deploy` | Records an unknown staging deploy. A second deploy is refused until you confirm. |
| `karigar confirm` | Attaches the smoke result to one deployment id. |
| `karigar rollback` | Restores the previous artifact id on the local staging double. |
| `karigar plugin test` | Runs the fake fourth runtime check. |
| `karigar plugin add --id <id>` | Loads that id only when it is on the local allowlist. |

`release` and `production` refuse a production deploy while `allowProductionDeployment` is false. There is no hosted production site behind those commands. Staging is a local stand-in, not a live server.

`attendance` uses invented people and invented amounts. It does not call a payroll system.

## What stays on your machine

`.karigar/` holds the pack file from `init`. `.karigar-local/` holds the run, evidence, and any demo git repo. Both belong to the directory where you started Karigar.

## Working on Karigar itself

This repository is the engine. Product rules are in [the PRD](docs/prd/Karigar-PRD.md). Module boundaries are in [the design](docs/architecture/design.md). The build sequence is in [the delivery program](docs/plan/2026-12-21-delivery-program.md).

```bash
pnpm install
pnpm test
pnpm test:integration
pnpm typecheck
```

`pnpm test` is the fast lane. `pnpm test:integration` is the integration lane. Nightly and opt-in checks do not run on every push. The repo expects pnpm 11.1.3.

From a checkout you can also run the CLI without npm:

```bash
node packages/cli/src/main.ts doctor
```

| Package | Role |
|---|---|
| `@karigar/contracts` | Schemas, events, error codes, port types |
| `@karigar/core` | Workflow compile, fold, confidence, and policy. No disk or network. |
| `@karigar/application` | Commands and queries shared by every host |
| `@karigar/team-default` | Default role and ceremony pack |
| `@karigar/workflows` | Default workflow pack |
| `@karigar/cli` | The terminal command, bundled into the npm package |
| `@karigar/sdk` | `createKarigar(deps)` for scripts |
| `@karigar/storage-sqlite` | State store and queue |
| `@karigar/artifact-fs` | Content-addressed files |
| `@karigar/runtime-mock` | The runtime used by `run` and by CI |
| `@karigar/runtime-codex` | Headless Codex boundary. Not called by `run`. |
| `@karigar/runtime-cursor` | Cursor Agent CLI boundary. Not called by `run`. |
| `@karigar/runtime-claude-code` | Claude Code boundary. Not called by `run`. |
| `@karigar/integration-local` | Local files and the practice pull request |
| `@karigar/integration-clickup` | ClickUp webhook and status checks |
| `@karigar/integration-github` | GitHub pull requests and checks |
| `@karigar/integration-gitlab` | GitLab merge requests and pipelines |
| `@karigar/gate-command` | Command gates |
| `@karigar/worker` | Lease, workspace, and runtime launch |

`@karigar/server` and `@karigar/web` are named in the design and are not part of this install. Postgres and S3 adapters exist as the same port shapes with injected clients. They do not start a live database or a live bucket.
