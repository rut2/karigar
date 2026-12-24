import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));
const packageNames = [
  "contracts",
  "core",
  "application",
  "team-default",
  "workflows",
  "cli",
  "sdk",
  "storage-sqlite",
  "storage-postgres",
  "artifact-fs",
  "artifact-s3",
  "runtime-mock",
  "runtime-codex",
  "runtime-cursor",
  "runtime-claude-code",
  "runtime-plugin",
  "integration-local",
  "integration-clickup",
  "integration-github",
  "integration-gitlab",
  "gate-command",
  "worker",
  "server",
  "web",
];

const alias = Object.fromEntries(
  packageNames.map((name) => [`@karigar/${name}`, path.join(root, "packages", name, "src/index.ts")]),
);

export default defineConfig({
  resolve: { alias },
  test: {
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      all: true,
      include: [
        "packages/contracts/src/**/*.ts",
        "packages/core/src/**/*.ts",
        "packages/application/src/**/*.ts",
      ],
      exclude: ["**/*.test.ts"],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
    projects: [
      {
        resolve: { alias },
        test: {
          name: "fast",
          include: ["tests/**/*.test.ts", "packages/*/src/**/*.test.ts"],
          exclude: ["tests/integration/**", "tests/e2e/**", "tests/nightly/**", "tests/opt-in/**"],
          environment: "node",
        },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts", "tests/e2e/**/*.test.ts"],
          environment: "node",
          testTimeout: 30_000,
        },
      },
      {
        resolve: { alias },
        test: {
          name: "nightly",
          include: ["tests/nightly/**/*.test.ts"],
          environment: "node",
          testTimeout: 120_000,
        },
      },
      {
        resolve: { alias },
        test: {
          name: "opt-in",
          include: ["tests/opt-in/**/*.test.ts"],
          environment: "node",
          testTimeout: 120_000,
        },
      },
    ],
  },
});
