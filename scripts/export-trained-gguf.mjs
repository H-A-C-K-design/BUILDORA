#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const modelsRoot = path.join(rootDir, ".buildora-models");
const mergedDir = path.join(modelsRoot, "buildora-web-1.5b-merged");
const converter = path.join(modelsRoot, "tools", "convert_hf_to_gguf.py");
const outDir = path.join(modelsRoot, "buildora-web-1.5b");
const outGguf = path.join(outDir, "buildora-web-1.5b-q8_0.gguf");

if (!fs.existsSync(mergedDir)) {
  console.error(`[export-gguf] Merged model folder not found at ${mergedDir}. Run 'npm run train:local' first.`);
  process.exit(1);
}
if (!fs.existsSync(converter)) {
  console.error(`[export-gguf] Converter script missing at ${converter}.`);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
const outtype = process.env.BUILDORA_EXPORT_GGUF_TYPE || "q8_0";

console.log(`[export-gguf] Converting ${mergedDir} -> ${outGguf} (${outtype})...`);
const res = spawnSync(
  process.env.PYTHON || "python",
  [converter, mergedDir, "--outtype", outtype, "--outfile", outGguf],
  { cwd: rootDir, stdio: "inherit" }
);

if (res.status !== 0) {
  process.exit(res.status ?? 1);
}

const sizeMb = (fs.statSync(outGguf).size / (1024 * 1024)).toFixed(1);
console.log(`[export-gguf] Exported trained Buildora model: ${outGguf} (${sizeMb} MB)`);
