# Sprint 3 Repository Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist accepted work and run the command pipeline on fake ports.

**Architecture:** `@karigar/application` calls `@karigar/core`, then commits state and the outbox in one store transaction. External ports run only after commit. SQLite and the filesystem are adapters. Tests of the pipeline use in-memory fakes.

**Tech Stack:** Node `node:sqlite`, SHA-256 files, Vitest.

## Global Constraints

- `ceremony` and `pinSkills` return `unsupported` until Sprint 7.
- Dry-run does not commit and does not call `execute`.
- Application, contracts, and core stay at 100% line and branch.
- SQLite and artifact tests use a private temp directory per test.

---

### Task 1: Pipeline and adapters

- [x] Application commands on fake ports, including the six pipeline steps and dry-run.
- [x] SQLite WAL store with leases, fencing, inbox, and outbox.
- [x] Content-addressed artifact files.

Exit: `pnpm test:coverage` and `pnpm test:integration` pass.
