import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { clickUpReady } from "./watch.ts";

const DEFAULT_URL = "http://127.0.0.1:4317";

export function serverEntry(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const bundled = path.join(here, "server.js");
  if (existsSync(bundled)) return bundled;
  return fileURLToPath(new URL("../../server/src/main.ts", import.meta.url));
}

export function cliEntry(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const bundled = path.join(here, "cli.js");
  if (existsSync(bundled)) return bundled;
  return fileURLToPath(new URL("./main.ts", import.meta.url));
}

function watchAlive(file: string): boolean {
  if (!existsSync(file)) return false;
  const pid = Number(readFileSync(file, "utf8").trim());
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function ensureWatch(
  directory: string,
  launch: (
    command: string,
    args: string[],
    options: Parameters<typeof spawn>[2],
  ) => { unref(): void; pid?: number },
  env: NodeJS.ProcessEnv,
): void {
  if (!clickUpReady(directory, env)) return;
  const pidFile = path.join(directory, ".karigar-local", "clickup-watch.pid");
  if (watchAlive(pidFile)) return;
  try {
    const child = launch(process.execPath, [cliEntry(), "watch", "clickup"], {
      cwd: directory,
      detached: true,
      stdio: "ignore",
      env,
    });
    child.unref();
    if (!child.pid) return;
    mkdirSync(path.dirname(pidFile), { recursive: true });
    writeFileSync(pidFile, String(child.pid));
  } catch {
    return;
  }
}

export function launchBoard(
  directory: string,
  options: {
    spawn?: (
      command: string,
      args: string[],
      options: Parameters<typeof spawn>[2],
    ) => Pick<ChildProcess, "unref"> & { pid?: number };
    open?: (url: string) => void;
    env?: NodeJS.ProcessEnv;
  } = {},
): string {
  const env = options.env ?? process.env;
  const urlFile = path.join(directory, ".karigar-local", "board.url");
  const existing = readUrl(urlFile);
  const launch = options.spawn ?? spawn;
  if (existing) {
    ensureWatch(directory, launch, env);
    return `The board is already open at ${existing}.`;
  }
  try {
    const child = launch(process.execPath, [serverEntry()], {
      cwd: directory,
      detached: true,
      stdio: "ignore",
      env: {
        ...env,
        KARIGAR_BOARD_DIRECTORY: directory,
        KARIGAR_BOARD_ACTOR: userInfo().username,
      },
    });
    child.unref();
  } catch {
    return "The board did not open.";
  }
  const url = waitForUrl(urlFile);
  if (!url) return `The board is already open at ${DEFAULT_URL}.`;
  (options.open ?? openBrowser)(url);
  ensureWatch(directory, launch, env);
  return `The board is open at ${url}.`;
}

function readUrl(file: string): string | undefined {
  if (!existsSync(file)) return undefined;
  const url = readFileSync(file, "utf8").trim();
  return url || undefined;
}

function waitForUrl(file: string): string | undefined {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const url = readUrl(file);
    if (url) return url;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  }
  return undefined;
}

function openBrowser(url: string) {
  if (process.env.KARIGAR_NO_BROWSER === "1") return;
  const command =
    process.platform === "darwin"
      ? "open"
      : process.platform === "win32"
        ? "cmd"
        : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  const child = spawn(command, args, { detached: true, stdio: "ignore" });
  child.unref();
}
