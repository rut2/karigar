import { chmodSync, cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, "dist");
const version = process.env.KARIGAR_VERSION ?? "0.0.0";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(root, "src/main.ts")],
  outfile: path.join(out, "main.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  banner: { js: "#!/usr/bin/env node" },
  legalComments: "none",
});
chmodSync(path.join(out, "main.js"), 0o755);

await esbuild.build({
  entryPoints: [path.resolve(root, "../server/src/main.ts")],
  outfile: path.join(out, "server.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  legalComments: "none",
});
cpSync(path.resolve(root, "../web/public"), path.join(out, "public"), { recursive: true });

const fixtures = path.resolve(root, "../../tests/fixtures");
for (const name of [
  "FX-R1-FAILING-TEST",
  "FX-ATTENDANCE-SYNTH",
  "FX-DEPLOY-UNKNOWN",
  "FX-DEPLOY-CONFIRM",
]) {
  cpSync(path.join(fixtures, name), path.join(out, "fixtures", name), { recursive: true });
}

mkdirSync(path.join(out, "workflows"), { recursive: true });
cpSync(
  path.resolve(root, "../workflows/feature.json"),
  path.join(out, "workflows", "feature.json"),
);
cpSync(path.resolve(root, "../team-default/skills"), path.join(out, "skills"), {
  recursive: true,
});

cpSync(path.resolve(root, "../../LICENSE"), path.join(out, "LICENSE"));
cpSync(path.resolve(root, "../../README.md"), path.join(out, "README.md"));
writeFileSync(
  path.join(out, "package.json"),
  `${JSON.stringify(
    {
      name: "@rut2prajapati/karigar",
      version,
      description: "Local-first engine for a Scrum team of agents.",
      type: "module",
      license: "MIT",
      repository: {
        type: "git",
        url: "git+https://github.com/rut2/karigar.git",
      },
      bin: { karigar: "./main.js" },
      files: [
        "main.js",
        "fixtures",
        "workflows",
        "skills",
        "server.js",
        "public",
        "LICENSE",
        "README.md",
      ],
      engines: { node: ">=24" },
    },
    null,
    2,
  )}\n`,
);
