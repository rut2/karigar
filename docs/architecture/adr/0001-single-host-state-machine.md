# ADR 0001: Single-host state machine

| Field | Value |
|---|---|
| Status | Accepted for the local host |
| Date | 21 December 2026 |

## Context

Karigar is one application service and many hosts. Core is a pure fold: given state and a command, it returns the next state and the effects to perform. Adapters are the only modules that touch disk, processes, or the network. The design map is [design.md](../design.md).

## Decision

- Local mode is one process, SQLite WAL, an in-process worker, and concurrency 1 to 4.
- The CLI is the first composition root. The SDK is the embeddable host. `@karigar/server` and `@karigar/web` are the local board. The CLI spawns the server and does not import it.
- The installable workspace contains the packages in design sections 3.1 and 3.2, plus the local board.
- `@karigar/storage-postgres` and `@karigar/artifact-s3` are workspace members from M5 and pass the same port suites as SQLite and the filesystem. The local board uses SQLite.
- `allowProductionDeployment` stays false.
- The toolchain is Node `>=24`. This workspace was created on Node 24.14.0, the LTS installed in the build environment, with pnpm 11.1.3.

## Consequences

A module that needs an import across a forbidden edge changes the design document in the same change. Postgres, object storage, and a separate worker process wait until M5 and must pass the same port suites as the local adapters. Default CI does not call a billable model.
