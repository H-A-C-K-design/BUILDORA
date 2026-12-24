#!/usr/bin/env node
/**
 * Buildora Signed Reverse-Proxy GPU API Gateway (Port 8088)
 *
 * Implements the exact reverse-proxy behavior configured in nginx/buildora-gpu.conf:
 * - Authenticates /v1/* requests via /api/v1/verify using per-partner Bearer / X-API-Key credentials
 * - Enforces allowed-model checks and per-credential RPM limits cleanly
 * - Streams SSE / chat completions straight from local GPU llama-server (127.0.0.1:8090)
 * - Serves shareable partner SDK & embeddable widget assets under /plugin/*
 */
import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const modelsRoot = path.join(rootDir, ".buildora-models");
const pluginSdkDir = path.join(rootDir, "plugins", "buildora-gpu-plugin", "sdk");
const statePath = path.join(modelsRoot, ".gateway-state.json");

const PORT = Number(process.env.GATEWAY_PORT || 8088);
const HOST = process.env.GATEWAY_HOST || "0.0.0.0";
const GPU_UPSTREAM = (
  process.env.GPU_UPSTREAM_URL ||
  process.env.CUSTOM_LLM_BASE_URL ||
  "http://127.0.0.1:8090"
)
  .replace(/\/v1\/?$/, "")
  .replace(/\/+$/, "");
const APP_URL = (process.env.BUILDORA_APP_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-API-Key, X-Target-Model",
  "X-Gateway-Engine": "buildora-node-proxy",
};

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    ...CORS_HEADERS,
    ...extraHeaders,
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(JSON.stringify(data));
}

function readBodyBuffer(req, maxBytes = 16 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Request payload exceeds 16 MB limit."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function checkGpuHealth() {
  try {
    const r = await fetch(`${GPU_UPSTREAM}/v1/models`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!r.ok) return { online: false, models: [] };
    const j = await r.json();
    const models = [...(j.data || []).map((m) => m.id), ...(j.models || []).map((m) => m.model)].filter(Boolean);
    return { online: true, models: Array.from(new Set(models)) };
  } catch {
    return { online: false, models: [] };
  }
}

async function verifyCredentialWithApp(req, targetModel) {
  try {
    const verifyRes = await fetch(`${APP_URL}/api/v1/verify`, {
      method: "GET",
      headers: {
        ...(req.headers.authorization ? { "x-original-authorization": String(req.headers.authorization) } : {}),
        ...(req.headers["x-api-key"] ? { "x-api-key": String(req.headers["x-api-key"]) } : {}),
        "x-original-uri": req.url || "/v1/chat/completions",
        "x-original-method": req.method || "GET",
        ...(targetModel ? { "x-target-model": targetModel } : {}),
      },
      signal: AbortSignal.timeout(4000),
    });
    const body = await verifyRes.json().catch(() => ({}));
    return {
      ok: verifyRes.ok,
      status: verifyRes.status,
      body,
      partner: verifyRes.headers.get("x-buildora-partner") || "",
      keyId: verifyRes.headers.get("x-buildora-key-id") || "",
    };
  } catch (err) {
    return {
      ok: false,
      status: 503,
      body: { error: { message: `Credential verification service unreachable at ${APP_URL} (${err.message}).` } },
    };
  }
}

if (process.argv.includes("--with-gpu")) {
  const gpuScript = path.join(rootDir, "scripts", "start-local-llm.mjs");
  const args = process.argv.includes("--base") ? [gpuScript] : [gpuScript, "--trained"];
  const gpuChild = spawn(process.execPath, args, {
    cwd: rootDir,
    stdio: "inherit",
    windowsHide: true,
  });
  gpuChild.on("error", (err) => {
    console.error("[gateway] Failed to spawn local GPU server:", err.message);
  });
}

const server = http.createServer(async (req, res) => {
  const method = (req.method || "GET").toUpperCase();
  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
  const pathname = reqUrl.pathname;

  if (method === "OPTIONS") {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  if (pathname === "/health") {
    const gpu = await checkGpuHealth();
    sendJson(res, 200, {
      status: "ok",
      engine: "buildora-node-proxy",
      port: PORT,
      gpuUpstream: GPU_UPSTREAM,
      gpuOnline: gpu.online,
      models: gpu.models,
      nginxConfigAvailable: fs.existsSync(path.join(rootDir, "nginx", "buildora-gpu.conf")),
    });
    return;
  }

  if (pathname.startsWith("/plugin/")) {
    const rel = pathname.slice("/plugin/".length).replace(/[^a-zA-Z0-9._/-]/g, "");
    const targetFile = path.resolve(pluginSdkDir, rel);
    if (!targetFile.startsWith(pluginSdkDir) || !fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      sendJson(res, 404, { error: "Plugin asset not found." });
      return;
    }
    const ext = path.extname(targetFile).toLowerCase();
    const contentType =
      ext === ".js" || ext === ".mjs"
        ? "application/javascript; charset=utf-8"
        : ext === ".json"
        ? "application/json; charset=utf-8"
        : "text/plain; charset=utf-8";
    res.writeHead(200, { ...CORS_HEADERS, "Content-Type": contentType });
    fs.createReadStream(targetFile).pipe(res);
    return;
  }

  if (pathname.startsWith("/v1/")) {
    let rawBody = Buffer.alloc(0);
    let targetModel = typeof req.headers["x-target-model"] === "string" ? req.headers["x-target-model"] : undefined;

    if (method === "POST" || method === "PUT") {
      try {
        rawBody = await readBodyBuffer(req);
        if (rawBody.length > 0 && (req.headers["content-type"] || "").includes("application/json")) {
          const parsed = JSON.parse(rawBody.toString("utf8"));
          if (typeof parsed.model === "string" && parsed.model.trim()) {
            targetModel = parsed.model.trim();
          }
        }
      } catch (err) {
        sendJson(res, 400, { error: { message: err.message || "Invalid request body" } });
        return;
      }
    }

    const auth = await verifyCredentialWithApp(req, targetModel);
    if (!auth.ok) {
      sendJson(res, auth.status, auth.body);
      return;
    }

    const gpu = await checkGpuHealth();
    const isKnownLocalModel =
      targetModel === "buildora-web-1.5b-local" || targetModel === "qwen2.5-coder-7b-local";
    const needsHotSwap =
      isKnownLocalModel && gpu.models.length > 0 && !gpu.models.includes(targetModel);

    if (!gpu.online || needsHotSwap) {
      // Auto-boot or hot-swap requested local GPU model cleanly via Next.js runtime
      try {
        const nextV1Res = await fetch(`${APP_URL}/api${pathname}${reqUrl.search}`, {
          method,
          headers: {
            "Content-Type": req.headers["content-type"] || "application/json",
            ...(req.headers.authorization ? { Authorization: String(req.headers.authorization) } : {}),
            ...(req.headers["x-api-key"] ? { "X-API-Key": String(req.headers["x-api-key"]) } : {}),
          },
          body: rawBody.length > 0 ? rawBody : undefined,
        });
        res.writeHead(nextV1Res.status, {
          ...CORS_HEADERS,
          "Content-Type": nextV1Res.headers.get("content-type") || "application/json",
        });
        if (nextV1Res.body) {
          for await (const chunk of nextV1Res.body) {
            res.write(chunk);
          }
        }
        res.end();
        return;
      } catch (err) {
        sendJson(res, 502, { error: { message: `GPU backend offline (${err.message})` } });
        return;
      }
    }

    try {
      const upstreamRes = await fetch(`${GPU_UPSTREAM}${pathname}${reqUrl.search}`, {
        method,
        headers: {
          "Content-Type": req.headers["content-type"] || "application/json",
          ...(auth.partner ? { "X-Buildora-Partner": auth.partner } : {}),
        },
        body: rawBody.length > 0 ? rawBody : undefined,
      });

      const outHeaders = { ...CORS_HEADERS };
      const ct = upstreamRes.headers.get("content-type");
      if (ct) outHeaders["Content-Type"] = ct;
      if (ct && ct.includes("text/event-stream")) {
        outHeaders["Cache-Control"] = "no-cache, no-transform";
      }

      res.writeHead(upstreamRes.status, outHeaders);
      if (upstreamRes.body) {
        for await (const chunk of upstreamRes.body) {
          res.write(chunk);
        }
      }
      res.end();
    } catch (err) {
      sendJson(res, 502, {
        error: { message: `GPU inference proxy error: ${err instanceof Error ? err.message : "unknown"}` },
      });
    }
    return;
  }

  sendJson(res, 200, {
    service: "Buildora GPU API Gateway",
    engine: "buildora-node-proxy",
    endpoints: ["/health", "/v1/models", "/v1/chat/completions", "/plugin/widget.js", "/plugin/buildora-gpu-client.mjs"],
  });
});

server.listen(PORT, HOST, () => {
  fs.mkdirSync(modelsRoot, { recursive: true });
  fs.writeFileSync(
    statePath,
    JSON.stringify({
      pid: process.pid,
      port: PORT,
      gpuUpstream: GPU_UPSTREAM,
      startedAt: new Date().toISOString(),
    }),
    "utf8"
  );
  console.log(`[gateway] Buildora GPU Reverse-Proxy listening on http://${HOST}:${PORT} -> GPU ${GPU_UPSTREAM} (Auth via ${APP_URL}/api/v1/verify)`);
});

const cleanup = () => {
  try {
    if (fs.existsSync(statePath)) fs.unlinkSync(statePath);
  } catch {
    // ignore
  }
  process.exit(0);
};
process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);
