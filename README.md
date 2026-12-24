# Karigar

A karigar is a craftsperson. This one keeps a small team of agents on a repository. It writes down every decision, asks you when it is not sure, and will not send anything to production on its own.

You install one command. It runs on your machine. Your code stays in your repo. Karigar keeps its notes beside that repo, in a folder you do not commit.

## Start here

You need Node 24 or newer.

This guide ships in version 0.1.7.

```bash
npm install -D @rut2prajapati/karigar@0.1.7
npx karigar
```

Package page: [@rut2prajapati/karigar](https://www.npmjs.com/package/@rut2prajapati/karigar).

The documented start is `npx karigar`. With no arguments, in a terminal, it walks setup. After the pack exists, it opens a local board at `127.0.0.1`. You type what to build, confirm the preview, watch the run, answer a wait, and pause. The same board holds the sprint goal, the ClickUp scrum columns, the next requirement, the roster, a known-cost limit, and a wake interval. A wake starts the next queued requirement and never answers a person. A pipe, `--json`, or a non-TTY does not prompt and does not open the board.

### What that conversation does

It checks Node and git. It asks whether to connect ClickUp and GitHub, or to skip them. Connect or skip both advance. It does not ask for a token. For ClickUp it stores the environment variable name, and that variable must already hold the token. For GitHub it stores `owner/name`.

Yes on the preview writes `.karigar/pack.yaml` and `.karigar/connectors.json`. State stays in `.karigar-local/`. Nothing is written until yes. The scripted preview is still `karigar onboard --dry-run`.

When setup is complete, the next step is to say what to build in the same conversation. This path does not ask you to write `.karigar/requirement.md` by hand.

`onboard setup` is the non-interactive form. It takes `--clickup-env`, `--github-repo`, `--skip-clickup`, and `--skip-github`.

`doctor`, `init`, `run`, and `status` are still available for scripts. `run` is the practice job. `develop` reads a requirement file when you call it directly. `karigar watch clickup` is the later polling command. It reads `.karigar/clickup.yaml`. This conversation does not call ClickUp or GitHub during setup.

### What those four commands do

`doctor` looks at this computer. It checks Node and git, and it notices whether Codex, the Cursor Agent CLI, or Claude are installed. A missing tool is a note. Doctor still finishes. Those tools are only detected. This version does not call them to write code.

`init` writes `.karigar/pack.yaml` in the current directory. That file names the pack for this project. It does not change your source files.

`run` plays a built-in practice job, the R1 fixture, with a mock runtime. It saves the result in `.karigar-local/`. It does not implement a feature in your app. Leave `KARIGAR_GITHUB_REPO` unset unless you mean to publish that practice pull request to a GitHub repository.

`status` prints the saved run: what it is waiting on, the candidate SHA, and whether anything was merged.

Add this to `.gitignore` in the repo where you run Karigar:

```
.karigar-local/
```

Do not commit secrets or provider tokens. Karigar does not need them in the repo for `doctor`, `init`, `run`, or `onboard`.

## More commands

Run these from the same directory. They read and update `.karigar-local/`.

| Command                                                         | What you get                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `karigar answer --decision DEC-medium --revision <sha>`         | Records one human answer for that decision and that SHA. A second answer is refused. A different SHA is refused as stale.                                                                                                                                                                                                                                         |
| `karigar pause`                                                 | Pauses the same run. Accepted work stays put.                                                                                                                                                                                                                                                                                                                     |
| `karigar resume`                                                | Returns to the state from before the pause. It does not repeat an accepted stage.                                                                                                                                                                                                                                                                                 |
| `karigar graph`                                                 | Shows the plan stage and the implement stage, with the same hashes.                                                                                                                                                                                                                                                                                               |
| `karigar evidence`                                              | Shows the gate result and artifact refs for the candidate SHA.                                                                                                                                                                                                                                                                                                    |
| `karigar retry`                                                 | Reconciles the same pull request. It does not open a second one.                                                                                                                                                                                                                                                                                                  |
| `karigar release --candidate <sha>`                             | Reads the QA result, then refuses a production deploy.                                                                                                                                                                                                                                                                                                            |
| `karigar production --candidate <sha>`                          | Refuses production again, even when confidence is high.                                                                                                                                                                                                                                                                                                           |
| `karigar sprint`                                                | Prints the sprint record: ceremony ids, the empty daily scrum, and both skill pins.                                                                                                                                                                                                                                                                               |
| `karigar pin --proposal agree`                                  | Pins the next sprint only when everyone who worked agrees, confidence is high, and the eval passes. `object` and `governance` wait for a person.                                                                                                                                                                                                                  |
| `karigar attendance grace --actor synthetic-admin --minutes 10` | Saves a grace period on the synthetic attendance fixture.                                                                                                                                                                                                                                                                                                         |
| `karigar attendance preview --actor synthetic-admin`            | Shows a deduction. Stored payroll hours stay the same.                                                                                                                                                                                                                                                                                                            |
| `karigar attendance round`                                      | Prints the timezone and rounding example from the fixture.                                                                                                                                                                                                                                                                                                        |
| `karigar attendance policy --actor <name>`                      | An admin can read the policy. Anyone else is refused.                                                                                                                                                                                                                                                                                                             |
| `karigar attendance audit`                                      | Shows the change and how to roll it back.                                                                                                                                                                                                                                                                                                                         |
| `karigar deploy`                                                | Records an unknown staging deploy. A second deploy is refused until you confirm.                                                                                                                                                                                                                                                                                  |
| `karigar confirm`                                               | Attaches the smoke result to one deployment id.                                                                                                                                                                                                                                                                                                                   |
| `karigar rollback`                                              | Restores the previous artifact id on the local staging double.                                                                                                                                                                                                                                                                                                    |
| `karigar plugin test`                                           | Runs the fake fourth runtime check.                                                                                                                                                                                                                                                                                                                               |
| `karigar plugin add --id <id>`                                  | Loads that id only when it is on the local allowlist.                                                                                                                                                                                                                                                                                                             |
| `karigar onboard`                                               | Asks the setup questions in a terminal, then prints the one next action. `setup` is the non-interactive form. `--dry-run` writes nothing.                                                                                                                                                                                                                         |
| `karigar develop`                                               | Runs the default roster on `.karigar/requirement.md` with Cursor Agent. One unmerged pull request. `karigar run` stays the practice job.                                                                                                                                                                                                                          |
| `karigar integration connect clickup --dry-run`                 | Reads `.karigar/clickup.yaml` and prints the list id, name, and statuses. The token stays in `CLICKUP_TOKEN` (`tokenRef: env:CLICKUP_TOKEN`). Writes nothing.                                                                                                                                                                                                     |
| `karigar watch clickup`                                         | Polls that one list every 60 seconds. An open task with the configured tag starts `develop`. The default tag is `karigar-ready`. Set `intakeStatus` only when a ClickUp status must match too. Other open tasks get one readiness comment. One ticket at a time. The pull request stays unmerged. The local board shows Backlog, Doing, Waiting on you, and Done. |
| `karigar watch clickup --once`                                  | One poll, then exit.                                                                                                                                                                                                                                                                                                                                              |
| `karigar watch clickup --once --dry-run`                        | Prints the poll. No comment, no requirement file, no board snapshot, and no develop.                                                                                                                                                                                                                                                                              |

ClickUp watch reads `.karigar/clickup.yaml`:

```yaml
workspaceId: "<workspace-id>"
listId: "<list-id>"
tokenRef: env:CLICKUP_TOKEN
syncMode: polling
intakeTag: karigar-ready
```

`intakeStatus` is optional. Set it, for example to `Ready`, when a task must also be in that ClickUp status. Opening the board starts this watch when the token env var is set. A skipped ClickUp setup leaves the columns empty and does not call ClickUp.

`syncMode: webhook` is refused. This command does not open a listener. Put the token in the environment. Karigar does not write it to disk.

`release` and `production` refuse a production deploy while `allowProductionDeployment` is false. There is no hosted production site behind those commands. Staging is a local stand-in, not a live server.

`attendance` uses invented people and invented amounts. It does not call a payroll system.

## What stays on your machine

`.karigar/` holds the pack file from `init` or `onboard setup`. `.karigar-local/` holds the onboarding record, the run, evidence, and any demo git repo. Both belong to the directory where you started Karigar.

## Working on Karigar itself

This repository is the engine. Product rules are in [the PRD](docs/prd/Karigar-PRD.md). Module boundaries are in [the design](docs/architecture/design.md). The build sequence through M5 is in [the delivery program](docs/plan/2026-12-21-delivery-program.md). The proposed program after that is the [platform roadmap](docs/plan/2026-12-22-platform-roadmap.md).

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

| Package                        | Role                                                                 |
| ------------------------------ | -------------------------------------------------------------------- |
| `@karigar/contracts`           | Schemas, events, error codes, port types                             |
| `@karigar/core`                | Workflow compile, fold, confidence, and policy. No disk or network.  |
| `@karigar/application`         | Commands and queries shared by every host                            |
| `@karigar/team-default`        | Default role and ceremony pack                                       |
| `@karigar/workflows`           | Default workflow pack                                                |
| `@karigar/cli`                 | The terminal command, bundled into the npm package                   |
| `@karigar/sdk`                 | `createKarigar(deps)` for scripts                                    |
| `@karigar/storage-sqlite`      | State store and queue                                                |
| `@karigar/artifact-fs`         | Content-addressed files                                              |
| `@karigar/runtime-mock`        | The runtime used by `run` and by CI                                  |
| `@karigar/runtime-codex`       | Headless Codex boundary. Not called by `run`.                        |
| `@karigar/runtime-cursor`      | Cursor Agent CLI boundary. Called by `develop`. Not called by `run`. |
| `@karigar/runtime-claude-code` | Claude Code boundary. Not called by `run`.                           |
| `@karigar/integration-local`   | Local files and the practice pull request                            |
| `@karigar/integration-clickup` | ClickUp list polling, comments, webhook dedup, and status checks     |
| `@karigar/integration-github`  | GitHub pull requests and checks                                      |
| `@karigar/integration-gitlab`  | GitLab merge requests and pipelines                                  |
| `@karigar/gate-command`        | Command gates                                                        |
| `@karigar/worker`              | Lease, workspace, and runtime launch                                 |
| `@karigar/server`              | Local board. HTTP and SSE on `127.0.0.1`.                            |
| `@karigar/web`                 | Static board the server serves.                                      |

Postgres and S3 adapters exist as the same port shapes with injected clients. They do not start a live database or a live bucket. The local board uses SQLite.
