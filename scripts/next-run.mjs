import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const cmd = args[0] || "dev";
const rest = args.slice(1);

const env = { ...process.env };
const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");

let useWasm = false;
if (process.platform === "win32") {
  try {
    require("@next/swc-win32-x64-msvc");
  } catch {
    const wasmDir = path.join(process.cwd(), "node_modules", "@next", "swc-wasm-nodejs");
    if (fs.existsSync(wasmDir)) {
      useWasm = true;
      env.NEXT_TEST_WASM = "1";
      env.NEXT_TEST_WASM_DIR = wasmDir;
    }
  }
}

const nextArgs = [nextBin, cmd, ...rest];
if (useWasm && (cmd === "dev" || cmd === "build") && !rest.includes("--webpack")) {
  nextArgs.push("--webpack");
}

const child = spawn(process.execPath, nextArgs, {
  stdio: "inherit",
  env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
