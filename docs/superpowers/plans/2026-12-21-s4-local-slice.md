# Sprint 4 Local Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Karigar 0.1 demo on the mock runtime: one human question, a failed lying gate, and one unmerged pull request that resume does not duplicate.

**Architecture:** The worker composes a mock runtime, a command gate, and the local broker. The SDK builds the application only when the required ports are present. Real runtimes stay unshipped.

**Tech Stack:** Node process spawn for command gates, Vitest integration lane.

## Global Constraints

- Default CI does not call a billable model.
- A lying summary cannot flip a nonzero exit code.
- Paths outside the worktree are rejected.
- `docs/architecture/capability-matrix.md` records the read-only probes.

---

### Task 1: Demo

- [x] Mock runtime, command gate, local broker, worker demo, and `createKarigar`.
- [x] `E2E-M1-DEMO` and the gate, path, pack, and SDK tests.

Exit: `pnpm test:integration` passes.
