import { spawnSync } from "node:child_process";

export type PublishedPullRequest = {
  url: string;
  number: number;
  id: string;
};

function git(repo: string, args: string[]): string {
  const result = spawnSync(
    "git",
    ["-C", repo, "-c", "credential.helper=!gh auth git-credential", ...args],
    { encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "git failed");
  }
  return (result.stdout ?? "").trim();
}

function gh(args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync("gh", args, { encoding: "utf8" });
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export function publishGitHubFixturePullRequest(input: {
  fixtureRepo: string;
  baseSha: string;
  headSha: string;
  githubRepo: string;
  requirementId: string;
}): PublishedPullRequest {
  const remoteUrl = `https://github.com/${input.githubRepo}.git`;
  const remotes = git(input.fixtureRepo, ["remote"]);
  if (!remotes.split("\n").includes("github")) {
    git(input.fixtureRepo, ["remote", "add", "github", remoteUrl]);
  }
  git(input.fixtureRepo, [
    "push",
    "--force",
    "github",
    `${input.baseSha}:refs/heads/uat/m1-base`,
  ]);
  git(input.fixtureRepo, [
    "push",
    "--force",
    "github",
    `${input.headSha}:refs/heads/uat/m1-r1`,
  ]);
  const listed = gh([
    "pr",
    "list",
    "--repo",
    input.githubRepo,
    "--base",
    "uat/m1-base",
    "--head",
    "uat/m1-r1",
    "--state",
    "open",
    "--json",
    "number,url",
  ]);
  const existing = JSON.parse(listed.stdout || "[]") as Array<{
    number: number;
    url: string;
  }>;
  const found = existing[0];
  if (found) {
    gh([
      "pr",
      "edit",
      String(found.number),
      "--repo",
      input.githubRepo,
      "--body",
      `Requirement ${input.requirementId}\n\nCandidate SHA: ${input.headSha}\n`,
    ]);
    return { url: found.url, number: found.number, id: `pr-${found.number}` };
  }
  const created = gh([
    "pr",
    "create",
    "--repo",
    input.githubRepo,
    "--base",
    "uat/m1-base",
    "--head",
    "uat/m1-r1",
    "--title",
    "R1: fix the failing fixture",
    "--body",
    `Requirement ${input.requirementId}\n\nCandidate SHA: ${input.headSha}\n`,
  ]);
  if (created.status !== 0) {
    throw new Error(created.stderr || created.stdout || "gh pr create failed");
  }
  const url = created.stdout.trim();
  const number = Number(url.split("/").pop());
  return { url, number, id: `pr-${number}` };
}
