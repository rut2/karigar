import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { createSqliteStore } from "./index.ts";

const directories: string[] = [];

function tempFile(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-sqlite-"));
  directories.push(directory);
  return path.join(directory, "state.db");
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

it("stores a sprint row apart from runs", () => {
  const file = tempFile();
  const store = createSqliteStore(file);
  expect(store.version()).toBe(0);
  expect(store.commit({ id: "run-1", requirement: "fix login" }, []).ok).toBe(true);
  expect(store.version()).toBe(1);
  expect(
    store.commitSprint({
      sprintId: "SPR-1",
      goal: "Fix the login",
      ceremonies: [],
      activePin: "",
      nextPin: "",
      pending: [],
    }).ok,
  ).toBe(true);
  expect(store.version()).toBe(1);
  expect(store.read("run-1")).toMatchObject({ id: "run-1" });
  expect(store.read("sprint")).toBeUndefined();
  expect(store.readSprint()).toMatchObject({ goal: "Fix the login" });
  store.close();
  const reopened = createSqliteStore(file);
  expect(reopened.version()).toBe(1);
  expect(reopened.read("sprint")).toBeUndefined();
  expect(reopened.readSprint()).toMatchObject({ goal: "Fix the login" });
  reopened.close();
});
