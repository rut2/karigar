# Sprints 5 to 9 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the later milestone lanes on the tree without signing human UAT and without calling billable providers.

**Architecture:** Nightly and opt-in tests stay off push. ClickUp and SCM rules run against in-memory fakes. Retro and release rules stay in core. Postgres and object storage are adapters behind injected clients. The worker entry can run as its own process.

**Tech Stack:** Vitest projects `nightly`, `opt-in`, and `integration`.

## Global Constraints

- An agent does not fill `tests/uat/evidence/`.
- Real Codex, Cursor, Claude, ClickUp, GitHub, GitLab, Postgres, and S3 calls stay off the default lanes.
- `allowProductionDeployment` stays false.
- Attendance data is synthetic only.

---

### Task 1: Later lanes

- [x] Nightly fold guard and kill-mid-PR resume.
- [x] Opt-in runtime probe that does not mark a missing CLI shipped.
- [x] Fake ClickUp webhook idempotency and SCM protection.
- [x] Retro pin rule, ceremony record, staging rollback.
- [x] Postgres-shaped store, object store, plugin runtime, external worker process, and 100 synthetic tasks.

Exit: `pnpm test:coverage`, `pnpm test:integration`, `pnpm exec vitest run --project nightly`, and `pnpm exec vitest run --project opt-in` pass. Milestones stay `ready for UAT`.
