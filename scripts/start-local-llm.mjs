#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const modelsRoot = path.join(rootDir, ".buildora-models");
const runtimeDir = path.join(modelsRoot, "runtime");

const EXPECTED_Q4_K_M_BYTES = 4_683_073_536;

function findLmStudioLlamaServer() {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return null;
  const backendsDir = path.join(
    localAppData,
    "Programs",
    "LM Studio",
    "resources",
    "app",
    ".webpack",
    "bin",
    "extensions",
    "backends"
  );
  if (!fs.existsSync(backendsDir)) return null;

  const entries = fs
    .readdirSync(backendsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .reverse();

  // Prefer Vulkan backend on Windows because it ships self-contained GPU DLLs
  // and passes Authenticode verification alongside LM Studio.
  const preferredOrder = [
    ...entries.filter((name) => /llama\.cpp.*vulkan/i.test(name)),
    ...entries.filter((name) => /llama\.cpp.*avx2/i.test(name) && !/cuda|vulkan/i.test(name)),
  ];

  for (const folder of preferredOrder) {
    const candidate = path.join(backendsDir, folder, "llama-server.exe");
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function findLocalRuntimeLlamaServer(dir) {
  if (!fs.existsSync(dir)) return null;
  const direct = path.join(dir, "llama-server.exe");
  if (fs.existsSync(direct)) return direct;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(dir, entry.name, "llama-server.exe");
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function detectDiscreteGpuDevice(serverExe) {
  if (process.env.LOCAL_LLM_DEVICE) {
    return process.env.LOCAL_LLM_DEVICE;
  }
  const res = spawnSync(serverExe, ["--list-devices"], {
    cwd: path.dirname(serverExe),
    encoding: "utf8",
    windowsHide: true,
  });
  const combined = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
  for (const line of combined.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z0-9_-]+):\s+(.+)$/);
    if (!match) continue;
    const [, devId, label] = match;
    if (/nvidia|geforce|rtx|gtx|radeon rx/i.test(label)) {
      return devId;
    }
  }
  return null;
}

function findOllamaExecutable() {
  const candidates = [
    process.env.OLLAMA_BIN,
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, "Programs", "Ollama", "ollama.exe")
      : null,
    process.env.ProgramFiles
      ? path.join(process.env.ProgramFiles, "Ollama", "ollama.exe")
      : null,
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

const useTrainedVariant =
  process.argv.includes("--trained") || process.env.BUILDORA_LOCAL_VARIANT === "trained";

function resolveHostPort() {
  const envUrl = useTrainedVariant
    ? process.env.CUSTOM_TRAINED_LLM_BASE_URL || process.env.CUSTOM_LLM_BASE_URL
    : process.env.CUSTOM_LLM_BASE_URL;
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.hostname && parsed.port) {
        return { host: parsed.hostname, port: parsed.port };
      }
    } catch {
      // Fallback below
    }
  }
  return {
    host: process.env.LOCAL_LLM_HOST || "127.0.0.1",
    port: process.env.LOCAL_LLM_PORT || "8090",
  };
}

const defaultBaseGguf = path.join(
  modelsRoot,
  "Qwen2.5-Coder-7B-Instruct-GGUF",
  "qwen2.5-coder-7b-instruct-q4_k_m.gguf"
);
const defaultTrainedGguf = path.join(
  modelsRoot,
  "buildora-web-1.5b",
  "buildora-web-1.5b-q8_0.gguf"
);

const ggufPath =
  process.env.BUILDORA_LOCAL_GGUF ||
  (useTrainedVariant ? defaultTrainedGguf : defaultBaseGguf);

if (!fs.existsSync(ggufPath)) {
  console.error(`[local-llm] GGUF model not found at ${ggufPath}`);
  process.exit(1);
}

const stat = fs.statSync(ggufPath);
if (
  path.basename(ggufPath) === "qwen2.5-coder-7b-instruct-q4_k_m.gguf" &&
  stat.size < EXPECTED_Q4_K_M_BYTES
) {
  const pct = ((stat.size / EXPECTED_Q4_K_M_BYTES) * 100).toFixed(1);
  console.error(
    `[local-llm] GGUF download incomplete (${stat.size} / ${EXPECTED_Q4_K_M_BYTES} bytes, ${pct}%). Wait for download completion before starting.`
  );
  process.exit(1);
}

const { host, port } = resolveHostPort();
const alias = useTrainedVariant
  ? process.env.CUSTOM_TRAINED_LLM_MODEL || "buildora-web-1.5b-local"
  : process.env.CUSTOM_LLM_MODEL || "qwen2.5-coder-7b-local";
const ctxSize = process.env.LOCAL_LLM_CTX || "8192";
const gpuLayers = process.env.LOCAL_LLM_NGL || "all";

const llamaServerExe =
  process.env.LLAMA_SERVER_BIN ||
  findLmStudioLlamaServer() ||
  findLocalRuntimeLlamaServer(runtimeDir);

if (llamaServerExe) {
  const selectedDevice = detectDiscreteGpuDevice(llamaServerExe);
  const args = [
    "--model",
    ggufPath,
    "--host",
    host,
    "--port",
    port,
    "--alias",
    alias,
    "-ngl",
    gpuLayers,
    "-c",
    ctxSize,
    "-np",
    "1",
    "-ctk",
    "q8_0",
    "-ctv",
    "q8_0",
    "-fa",
    "auto",
    "--jinja",
    "--no-ui",
  ];
  if (selectedDevice) {
    args.push("--device", selectedDevice);
  }

  console.log(
    `[local-llm] Starting ${llamaServerExe} on http://${host}:${port}/v1 (model=${alias}, device=${selectedDevice ?? "auto"}, ngl=${gpuLayers}, ctx=${ctxSize})`
  );

  const statePath = path.join(modelsRoot, ".local-llm-state.json");
  const child = spawn(llamaServerExe, args, {
    cwd: path.dirname(llamaServerExe),
    stdio: "inherit",
    windowsHide: true,
  });

  if (child.pid) {
    try {
      fs.writeFileSync(
        statePath,
        JSON.stringify({
          pid: child.pid,
          wrapperPid: process.pid,
          host,
          port,
          model: alias,
          variant: useTrainedVariant ? "trained" : "base",
          startedAt: new Date().toISOString(),
        }),
        "utf8"
      );
    } catch {
      // Non-fatal state write
    }
  }

  const cleanupState = () => {
    try {
      if (fs.existsSync(statePath)) {
        const cur = JSON.parse(fs.readFileSync(statePath, "utf8"));
        if (cur?.pid === child.pid) {
          fs.unlinkSync(statePath);
        }
      }
    } catch {
      // ignore
    }
  };

  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, () => {
      cleanupState();
      if (!child.killed) {
        child.kill(sig);
      }
    });
  }

  child.on("exit", (code, signal) => {
    cleanupState();
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
} else {
  const ollamaExe = findOllamaExecutable();
  if (!ollamaExe) {
    console.error(
      "[local-llm] No signed llama-server.exe (LM Studio) or Ollama binary found. Install LM Studio or set LLAMA_SERVER_BIN."
    );
    process.exit(1);
  }
  console.log(`[local-llm] Falling back to Ollama binary at ${ollamaExe}`);
  const child = spawn(ollamaExe, ["serve"], {
    env: {
      ...process.env,
      OLLAMA_HOST: `${host}:${port}`,
      OLLAMA_MODELS: path.join(modelsRoot, "ollama"),
    },
    stdio: "inherit",
    windowsHide: true,
  });
  child.on("exit", (code) => process.exit(code ?? 0));
}
