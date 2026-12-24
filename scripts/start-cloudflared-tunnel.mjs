#!/usr/bin/env node
/**
 * Starts a signed Cloudflare Quick Tunnel (cloudflared.exe) forwarding HTTPS traffic
 * to the local Buildora GPU Reverse-Proxy Gateway on port 8088.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const modelsRoot = path.join(rootDir, ".buildora-models");
const statePath = path.join(modelsRoot, ".tunnel-state.json");

const PORT = Number(process.env.GATEWAY_PORT || 8088);

function findCloudflared() {
  const candidates = [
    process.env.CLOUDFLARED_BIN,
    "C:\\Program Files (x86)\\cloudflared\\cloudflared.exe",
    "C:\\Program Files\\cloudflared\\cloudflared.exe",
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return "cloudflared";
}

const bin = findCloudflared();
console.log(`[tunnel] Launching ${bin} -> http://127.0.0.1:${PORT} ...`);

const child = spawn(
  bin,
  ["tunnel", "--url", `http://127.0.0.1:${PORT}`, "--no-autoupdate"],
  {
    cwd: rootDir,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  }
);

let publishedUrl = null;
const onOutput = (chunk) => {
  const text = chunk.toString("utf8");
  process.stdout.write(text);
  if (!publishedUrl) {
    const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (m) {
      publishedUrl = m[0];
      fs.mkdirSync(modelsRoot, { recursive: true });
      fs.writeFileSync(
        statePath,
        JSON.stringify({
          pid: child.pid,
          url: publishedUrl,
          targetPort: PORT,
          startedAt: new Date().toISOString(),
        }),
        "utf8"
      );
      console.log(`\n[tunnel] Public HTTPS GPU Gateway URL ready: ${publishedUrl}/v1\n`);
    }
  }
};

child.stdout?.on("data", onOutput);
child.stderr?.on("data", onOutput);

const cleanup = () => {
  try {
    if (fs.existsSync(statePath)) fs.unlinkSync(statePath);
  } catch {
    // ignore
  }
  if (!child.killed) child.kill();
  process.exit(0);
};

process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);

child.on("exit", (code) => {
  try {
    if (fs.existsSync(statePath)) fs.unlinkSync(statePath);
  } catch {
    // ignore
  }
  process.exit(code ?? 0);
});
