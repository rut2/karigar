import { describe, expect, it } from "vitest";
import {
  createCursorRuntime,
  packageName,
  type CursorSpawnResult,
} from "./index.ts";

describe("cursor runtime", () => {
  it("names the package", () => {
    expect(packageName).toBe("@karigar/runtime-cursor");
  });

  it("reports capability when the binary is missing and auth when status fails", () => {
    const missing = createCursorRuntime({
      spawn() {
        throw new Error("spawn");
      },
      workspace: "/work",
      which: () => false,
      status: () => {
        throw new Error("status");
      },
    });
    expect(missing.probe()).toEqual({ ok: false, failureClass: "capability" });

    const unauthed = createCursorRuntime({
      spawn() {
        throw new Error("spawn");
      },
      workspace: "/work",
      which: () => true,
      status: () => ({ ok: false }),
    });
    expect(unauthed.probe()).toEqual({ ok: false, failureClass: "auth" });

    const ready = createCursorRuntime({
      spawn() {
        throw new Error("spawn");
      },
      workspace: "/work",
      which: () => true,
      status: () => ({ ok: true }),
    });
    expect(ready.probe().ok).toBe(true);
  });

  it("starts one fresh process per task and keeps a reviewer read-only", () => {
    const commands: string[][] = [];
    const runtime = createCursorRuntime({
      workspace: "/worktrees/implement",
      which: () => true,
      status: () => ({ ok: true }),
      spawn(_command, args) {
        commands.push(args);
        return {
          status: 0,
          stdout: JSON.stringify({ confidence: "high" }),
          stderr: "",
        };
      },
    });
    const write = runtime.execute({
      id: "implement",
      role: "software-engineer",
      prompt: "implement the requirement",
      workspace: "/worktrees/implement",
    });
    const review = runtime.execute({
      id: "review",
      role: "code-reviewer",
      prompt: "review the diff",
      workspace: "/worktrees/review",
      readOnly: true,
    });
    expect(write.outcome).toBe("succeeded");
    expect(write.confidence).toBe("high");
    expect(review.outcome).toBe("succeeded");
    expect(commands).toHaveLength(2);
    expect(commands[0]).toContain("--print");
    expect(commands[0]).toContain("--output-format");
    expect(commands[0]).toContain("json");
    expect(commands[0]).toContain("--trust");
    expect(commands[0]).toContain("--workspace");
    expect(commands[0]).toContain("/worktrees/implement");
    expect(commands[0]).not.toContain("--mode");
    expect(commands[0]).not.toContain("--force");
    expect(commands[0]).not.toContain("--resume");
    expect(commands[0]).not.toContain("--continue");
    expect(commands[0]?.join(" ")).not.toContain("api-key");
    expect(commands[1]).toContain("--mode");
    expect(commands[1]).toContain("plan");
    expect(commands[1]).toContain("/worktrees/review");
    expect(
      runtime.execute({
        id: "implement",
        role: "software-engineer",
        prompt: "again",
      }).outcome,
    ).toBe("succeeded");
    expect(commands).toHaveLength(3);
  });

  it("does not start the same task again while the exit is unknown", () => {
    let spawns = 0;
    const pending: CursorSpawnResult = { status: null, stdout: "", stderr: "" };
    const runtime = createCursorRuntime({
      workspace: "/work",
      which: () => true,
      status: () => ({ ok: true }),
      spawn() {
        spawns += 1;
        return pending;
      },
    });
    expect(
      runtime.execute({ id: "plan", role: "tech-lead", prompt: "plan" })
        .outcome,
    ).toBe("unknown");
    expect(
      runtime.execute({ id: "plan", role: "tech-lead", prompt: "plan" })
        .outcome,
    ).toBe("unknown");
    expect(spawns).toBe(1);
    expect(runtime.reconcile("plan").outcome).toBe("unknown");
    expect(spawns).toBe(1);
    pending.status = 0;
    expect(runtime.reconcile("plan").outcome).toBe("succeeded");
    expect(
      runtime.execute({ id: "plan", role: "tech-lead", prompt: "plan" })
        .outcome,
    ).toBe("succeeded");
    expect(spawns).toBe(2);
  });

  it("cancels the child and reconciles a failed exit", () => {
    let killed = false;
    const runtime = createCursorRuntime({
      workspace: "/work",
      which: () => true,
      status: () => ({ ok: true }),
      spawn(_command, _args, hooks) {
        hooks.kill = () => {
          killed = true;
        };
        return { status: null, stdout: "", stderr: "" };
      },
    });
    expect(
      runtime.execute({ id: "design", role: "architect", prompt: "design" })
        .outcome,
    ).toBe("unknown");
    expect(runtime.cancel("design")).toEqual({ outcome: "canceled" });
    expect(killed).toBe(true);
    expect(runtime.cancel("missing")).toEqual({ outcome: "unknown" });

    const failed = createCursorRuntime({
      workspace: "/work",
      which: () => true,
      status: () => ({ ok: true }),
      spawn() {
        return { status: 1, stdout: "", stderr: "no" };
      },
    });
    expect(
      failed.execute({ id: "design", role: "architect", prompt: "design" })
        .outcome,
    ).toBe("failed");
    expect(failed.reconcile("design").outcome).toBe("failed");
  });
});
