#!/usr/bin/env node
/**
 * Starts a signed Cloudflare Tunnel (cloudflared.exe) forwarding HTTPS traffic
 * to the local Buildora GPU Reverse-Proxy Gateway on port 8088.
 * Supports:
 * 1) Named persistent tunnel via CLOUDFLARE_TUNNEL_TOKEN + CLOUDFLARE_TUNNEL_PUBLIC_URL
 * 2) Local cert tunnel via CLOUDFLARE_TUNNEL_ID (~/.cloudflared/<id>.json)
 * 3) Quick ephemeral tunnel fallback (--url http://127.0.0.1:8088)
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const modelsRoot = path.join(rootDir, ".buildora-models");
const statePath = path.join(modelsRoot, ".tunnel-state.json");

const PORT = Number(process.env.GATEWAY_PORT || 8088);
const tunnelToken = process.env.CLOUDFLARE_TUNNEL_TOKEN?.trim() || "";
const tunnelId = process.env.CLOUDFLARE_TUNNEL_ID?.trim() || "";
const configuredPublicUrl =
  process.env.CLOUDFLARE_TUNNEL_PUBLIC_URL?.trim().replace(/\/+$/, "") || "";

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
const credFile = tunnelId
  ? path.join(os.homedir(), ".cloudflared", `${tunnelId}.json`)
  : "";

let cfArgs;
let mode = "quick";
if (tunnelToken) {
  mode = "named-token";
  cfArgs = ["tunnel", "--no-autoupdate", "run", "--token", tunnelToken];
} else if (tunnelId && fs.existsSync(credFile)) {
  mode = "named-cert";
  cfArgs = ["tunnel", "--no-autoupdate", "run", tunnelId];
} else {
  mode = "quick";
  cfArgs = ["tunnel", "--url", `http://127.0.0.1:${PORT}`, "--no-autoupdate"];
}

console.log(`[tunnel] Launching ${bin} (mode=${mode}) -> http://127.0.0.1:${PORT} ...`);

const child = spawn(bin, cfArgs, {
  cwd: rootDir,
  stdio: ["ignore", "pipe", "pipe"],
  windowsHide: true,
});

let publishedUrl = null;
const recordReady = (urlValue) => {
  publishedUrl = urlValue;
  fs.mkdirSync(modelsRoot, { recursive: true });
  fs.writeFileSync(
    statePath,
    JSON.stringify({
      pid: child.pid,
      url: urlValue,
      mode,
      targetPort: PORT,
      startedAt: new Date().toISOString(),
    }),
    "utf8"
  );
  console.log(`\n[tunnel] Public HTTPS GPU Gateway URL ready: ${urlValue}/v1\n`);
};

const onOutput = (chunk) => {
  const text = chunk.toString("utf8");
  process.stdout.write(text);
  if (!publishedUrl) {
    if (mode === "quick") {
      const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (m) recordReady(m[0]);
    } else if (/Registered tunnel connection/i.test(text)) {
      recordReady(configuredPublicUrl || `tunnel:${tunnelId || "named"}`);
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
