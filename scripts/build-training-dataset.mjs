#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, ".buildora-models", "training");
fs.mkdirSync(outDir, { recursive: true });
const compiledRunner = path.join(outDir, "build_dataset.compiled.mjs");

await build({
  entryPoints: [path.join(rootDir, "training", "build_dataset.ts")],
  bundle: true,
  outfile: compiledRunner,
  platform: "node",
  format: "esm",
  tsconfig: path.join(rootDir, "tsconfig.json"),
  packages: "external",
});

const run = spawnSync(process.execPath, [compiledRunner], {
  cwd: rootDir,
  stdio: "inherit",
});
fs.rmSync(compiledRunner, { force: true });
process.exit(run.status ?? 0);
