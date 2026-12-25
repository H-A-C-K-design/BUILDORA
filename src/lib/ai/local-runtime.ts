import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export class LocalLlmRuntimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LocalLlmRuntimeError";
  }
}

interface LocalLlmStateFile {
  pid?: number;
  wrapperPid?: number;
  host?: string;
  port?: string;
  model?: string;
  variant?: string;
}

export interface TrainingLockInfo {
  pid: number;
  startedAt?: string;
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    return code === "EPERM";
  }
}

export function getActiveTrainingLock(rootDir = process.cwd()): TrainingLockInfo | null {
  const lockPath = path.join(rootDir, ".buildora-models", ".training-lock.json");
  if (!fs.existsSync(lockPath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(lockPath, "utf8")) as Partial<TrainingLockInfo>;
    if (typeof raw.pid !== "number" || !Number.isInteger(raw.pid) || raw.pid <= 0) {
      return null;
    }
    if (!isProcessAlive(raw.pid)) {
      try {
        fs.unlinkSync(lockPath);
      } catch {
        // ignore cleanup race
      }
      return null;
    }
    return { pid: raw.pid, startedAt: raw.startedAt };
  } catch {
    return null;
  }
}

declare global {
  var __buildoraLocalLlmChild: ChildProcess | undefined;
  var __buildoraLocalLlmBootPromise: Promise<void> | undefined;
}

export type CloudHostPlatform =
  | "Vercel"
  | "Render"
  | "AWS Lambda"
  | "Railway"
  | "Fly.io"
  | "Cloud Run";

export function getCloudHostPlatform(): CloudHostPlatform | null {
  if (process.env.VERCEL === "1") return "Vercel";
  if (
    Boolean(process.env.RENDER) ||
    Boolean(process.env.RENDER_SERVICE_ID) ||
    Boolean(process.env.RENDER_EXTERNAL_HOSTNAME) ||
    process.cwd().replace(/\\/g, "/").startsWith("/opt/render")
  ) {
    return "Render";
  }
  if (Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)) return "AWS Lambda";
  if (Boolean(process.env.RAILWAY_ENVIRONMENT) || Boolean(process.env.RAILWAY_PROJECT_ID)) {
    return "Railway";
  }
  if (Boolean(process.env.FLY_APP_NAME)) return "Fly.io";
  if (Boolean(process.env.K_SERVICE)) return "Cloud Run";
  return null;
}

export function isServerlessRuntime(): boolean {
  return Boolean(getCloudHostPlatform());
}

export function isLoopbackUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "127.0.0.1" ||
      host === "localhost" ||
      host === "::1" ||
      host === "[::1]" ||
      host === "0.0.0.0"
    );
  } catch {
    return false;
  }
}

async function probeLocalModelsEndpoint(
  baseUrl: string
): Promise<{ reachable: boolean; loadedIds: string[] }> {
  try {
    const res = await fetch(`${baseUrl}/models`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return { reachable: false, loadedIds: [] };
    const json = (await res.json()) as {
      data?: Array<{ id?: string }>;
      models?: Array<{ model?: string; name?: string }>;
    };
    const ids = [
      ...(json.data ?? []).map((m) => m.id || ""),
      ...(json.models ?? []).map((m) => m.model || m.name || ""),
    ].filter(Boolean);
    return { reachable: true, loadedIds: ids };
  } catch {
    return { reachable: false, loadedIds: [] };
  }
}

function tryKillTrackedLocalLlm(): void {
  const child = globalThis.__buildoraLocalLlmChild;
  if (child && !child.killed) {
    try {
      child.kill();
    } catch {
      // ignore
    }
    globalThis.__buildoraLocalLlmChild = undefined;
  }

  const statePath = path.join(process.cwd(), ".buildora-models", ".local-llm-state.json");
  if (!fs.existsSync(statePath)) return;
  try {
    const state = JSON.parse(fs.readFileSync(statePath, "utf8")) as LocalLlmStateFile;
    for (const pid of [state.pid, state.wrapperPid]) {
      if (typeof pid === "number" && pid > 0) {
        try {
          process.kill(pid);
        } catch {
          // Process may have already exited
        }
      }
    }
    fs.unlinkSync(statePath);
  } catch {
    // ignore stale state errors
  }
}

async function waitForPortCleared(baseUrl: string, timeoutMs = 4000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const probe = await probeLocalModelsEndpoint(baseUrl);
    if (!probe.reachable) return;
    await new Promise((r) => setTimeout(r, 200));
  }
}

export async function ensureLocalCustomLlmReady(opts: {
  baseUrl: string;
  requestedModel: string;
  modelName: string;
  signal?: AbortSignal;
  rootDir?: string;
  skipAutoSpawn?: boolean;
}): Promise<void> {
  const cloudPlatform = getCloudHostPlatform();
  if (cloudPlatform) {
    if (isLoopbackUrl(opts.baseUrl)) {
      throw new LocalLlmRuntimeError(
        `Local GPU models (${opts.baseUrl}) run on your PC via http://localhost:3000 and cannot be reached from ${cloudPlatform} cloud. Connect a public HTTPS tunnel (e.g. cloudflared tunnel --url http://localhost:8088) in Dashboard -> API & Plugin, set CUSTOM_LLM_BASE_URL, or switch to a cloud model.`
      );
    }
    return;
  }

  if (opts.skipAutoSpawn) {
    const quickProbe = await probeLocalModelsEndpoint(opts.baseUrl);
    if (!quickProbe.reachable) {
      throw new LocalLlmRuntimeError(
        `Local GPU server is not running at ${opts.baseUrl}; skipping auto-spawn.`
      );
    }
    return;
  }

  if (!isLoopbackUrl(opts.baseUrl)) {
    return;
  }

  const resolvedRootDir = opts.rootDir ?? process.cwd();
  const trainingLock = getActiveTrainingLock(resolvedRootDir);
  if (trainingLock) {
    throw new LocalLlmRuntimeError(
      `Local GPU is busy running QLoRA model training (PID ${trainingLock.pid}); skipping local spawn so Buildora switches cleanly to cloud fallback.`
    );
  }

  const wantTrained =
    opts.requestedModel === "buildora-web-1.5b-local" ||
    opts.modelName === "buildora-web-1.5b-local";
  const targetAlias = wantTrained ? "buildora-web-1.5b-local" : "qwen2.5-coder-7b-local";

  const quickProbe = await probeLocalModelsEndpoint(opts.baseUrl);
  if (quickProbe.reachable && quickProbe.loadedIds.includes(targetAlias)) {
    return;
  }

  if (globalThis.__buildoraLocalLlmBootPromise) {
    await globalThis.__buildoraLocalLlmBootPromise;
    const afterWait = await probeLocalModelsEndpoint(opts.baseUrl);
    if (afterWait.reachable && afterWait.loadedIds.includes(targetAlias)) {
      return;
    }
  }

  const bootTask = (async () => {
    const probe = await probeLocalModelsEndpoint(opts.baseUrl);
    if (probe.reachable) {
      if (probe.loadedIds.includes(targetAlias)) {
        return;
      }
      // If a Buildora-tracked local LLM server is serving the other variant, hot-swap it
      const statePath = path.join(process.cwd(), ".buildora-models", ".local-llm-state.json");
      const canHotSwap =
        Boolean(globalThis.__buildoraLocalLlmChild) || fs.existsSync(statePath);
      if (!canHotSwap) {
        // Externally managed server (e.g. Ollama / manual LM Studio) - keep using it cleanly
        return;
      }
      tryKillTrackedLocalLlm();
      await waitForPortCleared(opts.baseUrl, 4500);
    }

    const rootDir = resolvedRootDir;
    const launcherScript = path.join(rootDir, "scripts", "start-local-llm.mjs");
    const targetGguf = wantTrained
      ? path.join(rootDir, ".buildora-models", "buildora-web-1.5b", "buildora-web-1.5b-q8_0.gguf")
      : path.join(
          rootDir,
          ".buildora-models",
          "Qwen2.5-Coder-7B-Instruct-GGUF",
          "qwen2.5-coder-7b-instruct-q4_k_m.gguf"
        );

    if (!fs.existsSync(launcherScript) || !fs.existsSync(targetGguf)) {
      throw new LocalLlmRuntimeError(
        `Local GPU model file not found for ${targetAlias} (${targetGguf}). Run 'npm run ${
          wantTrained ? "local-llm:trained" : "local-llm"
        }' or switch to a cloud model.`
      );
    }

    const parsedUrl = new URL(opts.baseUrl);
    const args = wantTrained ? [launcherScript, "--trained"] : [launcherScript];
    const child = spawn(process.execPath, args, {
      cwd: rootDir,
      env: {
        ...process.env,
        LOCAL_LLM_HOST: parsedUrl.hostname,
        LOCAL_LLM_PORT: parsedUrl.port || "8090",
      },
      stdio: "ignore",
      windowsHide: true,
      detached: true,
    });
    child.unref();
    globalThis.__buildoraLocalLlmChild = child;

    const deadline = Date.now() + 45_000;
    while (Date.now() < deadline) {
      if (opts.signal?.aborted) {
        throw new Error("ABORTED_BY_USER");
      }
      const ready = await probeLocalModelsEndpoint(opts.baseUrl);
      if (ready.reachable) {
        return;
      }
      if (child.exitCode !== null) {
        throw new LocalLlmRuntimeError(
          `Local GPU launcher exited unexpectedly (code ${child.exitCode}) while starting ${targetAlias}.`
        );
      }
      await new Promise((r) => setTimeout(r, 450));
    }

    throw new LocalLlmRuntimeError(
      `Timed out waiting for local GPU model ${targetAlias} at ${opts.baseUrl}. Run 'npm run ${
        wantTrained ? "local-llm:trained" : "local-llm"
      }' manually and retry.`
    );
  })();

  globalThis.__buildoraLocalLlmBootPromise = bootTask;
  try {
    await bootTask;
  } finally {
    if (globalThis.__buildoraLocalLlmBootPromise === bootTask) {
      globalThis.__buildoraLocalLlmBootPromise = undefined;
    }
  }
}
