import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

export const packageName = "@karigar/integration-local";

export { publishGitHubFixturePullRequest } from "./github.ts";
export type { PublishedPullRequest } from "./github.ts";

export type LocalPullRequest = {
  id: string;
  merged: false;
  key: string;
  url: string;
  requirementIds: string[];
  candidateSha: string;
};

export type PullRequestDetails = {
  requirementIds?: string[];
  candidateSha?: string;
};

function render(record: LocalPullRequest): string {
  return [
    `# ${record.id}`,
    "",
    `- id: ${record.id}`,
    `- url: ${record.url}`,
    `- requirementIds: ${record.requirementIds.join(", ")}`,
    `- candidateSha: ${record.candidateSha}`,
    `- merged: false`,
    `- key: ${record.key}`,
    "",
  ].join("\n");
}

function field(text: string, name: string): string {
  const match = text.match(new RegExp(`^- ${name}: (.+)$`, "m"));
  return match?.[1]?.trim() ?? "";
}

function parseRecord(text: string): LocalPullRequest | undefined {
  const id = field(text, "id");
  const key = field(text, "key");
  const url = field(text, "url");
  if (!id || !key || !url) return undefined;
  const requirementIds = field(text, "requirementIds")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return {
    id,
    key,
    url,
    requirementIds,
    candidateSha: field(text, "candidateSha"),
    merged: false,
  };
}

function prNumber(id: string): number {
  const value = Number(id.slice(3));
  return Number.isInteger(value) ? value : 0;
}

function readRecords(directory: string): LocalPullRequest[] {
  const folder = path.join(directory, "pull-requests");
  mkdirSync(folder, { recursive: true });
  const records: LocalPullRequest[] = [];
  for (const entry of readdirSync(folder)) {
    if (!entry.endsWith(".md")) continue;
    const parsed = parseRecord(readFileSync(path.join(folder, entry), "utf8"));
    if (parsed) records.push(parsed);
  }
  return records.sort((left, right) => prNumber(left.id) - prNumber(right.id));
}

function writeRecord(directory: string, record: LocalPullRequest): void {
  const folder = path.join(directory, "pull-requests");
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${record.id}.md`);
  const partial = `${file}.partial`;
  writeFileSync(partial, render(record));
  renameSync(partial, file);
}

export function createLocalBroker(directory?: string) {
  const pullRequests = new Map<string, LocalPullRequest>();
  return {
    intake(markdown: string) {
      return {
        hash: createHash("sha256").update(markdown).digest("hex"),
        text: markdown,
      };
    },
    openPullRequest(
      key: string,
      details: PullRequestDetails = {},
    ): LocalPullRequest {
      if (directory) {
        const existing = readRecords(directory).find(
          (record) => record.key === key,
        );
        if (existing) return existing;
        const records = readRecords(directory);
        const id = `pr-${records.reduce((max, record) => Math.max(max, prNumber(record.id)), 0) + 1}`;
        const file = path.join(directory, "pull-requests", `${id}.md`);
        const created: LocalPullRequest = {
          id,
          key,
          merged: false,
          url: pathToFileURL(file).href,
          requirementIds: details.requirementIds ?? [],
          candidateSha: details.candidateSha ?? "",
        };
        writeRecord(directory, created);
        return created;
      }
      const existing = pullRequests.get(key);
      if (existing) return existing;
      const created: LocalPullRequest = {
        id: `pr-${pullRequests.size + 1}`,
        key,
        merged: false,
        url: "",
        requirementIds: details.requirementIds ?? [],
        candidateSha: details.candidateSha ?? "",
      };
      pullRequests.set(key, created);
      return created;
    },
    list(): LocalPullRequest[] {
      if (directory) return readRecords(directory);
      return [...pullRequests.values()];
    },
  };
}
