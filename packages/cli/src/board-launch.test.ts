import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { launchBoard, serverEntry } from "./board-launch.ts";

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

it("reuses a board that is already open and starts one when it is not", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-launch-"));
  directories.push(directory);
  const urlFile = path.join(directory, ".karigar-local", "board.url");
  mkdirSync(path.dirname(urlFile), { recursive: true });
  writeFileSync(urlFile, "http://127.0.0.1:4317\n");
  let spawned = 0;
  expect(
    launchBoard(directory, {
      spawn: () => {
        spawned += 1;
        return { unref() {} };
      },
    }),
  ).toBe("The board is already open at http://127.0.0.1:4317.");
  expect(spawned).toBe(0);

  const fresh = mkdtempSync(path.join(tmpdir(), "karigar-launch-"));
  directories.push(fresh);
  const opened: string[] = [];
  const sentence = launchBoard(fresh, {
    spawn: () => {
      const file = path.join(fresh, ".karigar-local", "board.url");
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, "http://127.0.0.1:4399");
      return { unref() {} };
    },
    open: (url) => opened.push(url),
  });
  expect(sentence).toBe("The board is open at http://127.0.0.1:4399.");
  expect(opened).toEqual(["http://127.0.0.1:4399"]);
  expect(serverEntry()).toContain("server");
});

it("starts one ClickUp watch when the token is set and skips a second one", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-launch-"));
  directories.push(directory);
  mkdirSync(path.join(directory, ".karigar"), { recursive: true });
  writeFileSync(
    path.join(directory, ".karigar", "clickup.yaml"),
    [
      "workspaceId: w1",
      "listId: list-1",
      "tokenRef: env:CLICKUP_TOKEN",
      "syncMode: polling",
      "",
    ].join("\n"),
  );
  const calls: string[][] = [];
  const env = { CLICKUP_TOKEN: "pk_test" };
  const spawn = (_command: string, args: string[]) => {
    calls.push(args);
    if (args.includes("watch")) return { pid: process.pid, unref() {} };
    const file = path.join(directory, ".karigar-local", "board.url");
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "http://127.0.0.1:4401");
    return { unref() {} };
  };
  expect(launchBoard(directory, { spawn, open: () => undefined, env })).toBe(
    "The board is open at http://127.0.0.1:4401.",
  );
  expect(
    calls.filter((args) => args.includes("watch") && args.includes("clickup")),
  ).toHaveLength(1);
  launchBoard(directory, { spawn, open: () => undefined, env });
  expect(
    calls.filter((args) => args.includes("watch") && args.includes("clickup")),
  ).toHaveLength(1);
  writeFileSync(
    path.join(directory, ".karigar-local", "clickup-watch.pid"),
    "2147483646",
  );
  launchBoard(directory, { spawn, open: () => undefined, env });
  expect(
    calls.filter((args) => args.includes("watch") && args.includes("clickup")),
  ).toHaveLength(2);

  const skipped = mkdtempSync(path.join(tmpdir(), "karigar-launch-"));
  directories.push(skipped);
  const skippedCalls: string[][] = [];
  launchBoard(skipped, {
    env,
    open: () => undefined,
    spawn: (_command, args) => {
      skippedCalls.push(args);
      const file = path.join(skipped, ".karigar-local", "board.url");
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, "http://127.0.0.1:4402");
      return { unref() {} };
    },
  });
  expect(skippedCalls.some((args) => args.includes("watch"))).toBe(false);
});

it("says the board did not open when the process cannot start", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "karigar-launch-"));
  directories.push(directory);
  expect(
    launchBoard(directory, {
      spawn: () => {
        throw new Error("nope");
      },
    }),
  ).toBe("The board did not open.");
});
