import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getActiveTrainingLock, isServerlessRuntime } from "@/lib/ai/local-runtime";

export interface GatewayStateFile {
  pid?: number;
  port?: number;
  gpuUpstream?: string;
  startedAt?: string;
}

export interface GatewayDiagnostics {
  serverless: boolean;
  gpuPort: number;
  gpuReachable: boolean;
  gpuModels: string[];
  gpuTrainingBusy: boolean;
  gpuTrainingPid: number | null;
  gatewayPort: number;
  gatewayReachable: boolean;
  gatewayEngine: "nginx" | "buildora-node-proxy" | "offline";
  nginxBinaryPath: string | null;
  nginxConfigExists: boolean;
}

declare global {
  var __buildoraGatewayChild: ChildProcess | undefined;
}

export function resolveGatewayConfig(): {
  gatewayPort: number;
  gpuUpstreamUrl: string;
  gatewayPublicUrl: string;
} {
  const gatewayPort = Number(process.env.GATEWAY_PORT || 8088);
  const gpuBase =
    process.env.CUSTOM_TRAINED_LLM_BASE_URL?.trim() ||
    process.env.CUSTOM_LLM_BASE_URL?.trim() ||
    "http://127.0.0.1:8090/v1";
  const gpuUpstreamUrl = gpuBase.replace(/\/v1\/?$/, "").replace(/\/+$/, "");
  const gatewayPublicUrl =
    process.env.BUILDORA_GATEWAY_PUBLIC_URL?.trim() ||
    `http://localhost:${gatewayPort}/v1`;
  return { gatewayPort, gpuUpstreamUrl, gatewayPublicUrl };
}

export function findInstalledNginxBinary(): string | null {
  if (isServerlessRuntime()) return null;
  const fixedCandidates = [
    process.env.NGINX_BIN?.trim() || "",
    "C:\\nginx\\nginx.exe",
    "C:\\tools\\nginx\\nginx.exe",
  ].filter(Boolean);
  for (const c of fixedCandidates) {
    if (fs.existsSync(c)) return c;
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const wingetDir = path.join(localAppData, "Microsoft", "WinGet", "Packages");
    if (fs.existsSync(wingetDir)) {
      for (const entry of fs.readdirSync(wingetDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.toLowerCase().startsWith("nginx")) continue;
        const pkgDir = path.join(wingetDir, entry.name);
        for (const sub of fs.readdirSync(pkgDir, { withFileTypes: true })) {
          if (!sub.isDirectory()) continue;
          const exe = path.join(pkgDir, sub.name, "nginx.exe");
          if (fs.existsSync(exe)) return exe;
        }
      }
    }
  }
  return null;
}

export async function getGatewayDiagnostics(): Promise<GatewayDiagnostics> {
  const { gatewayPort, gpuUpstreamUrl } = resolveGatewayConfig();
  const lock = getActiveTrainingLock();
  const nginxConfigExists = fs.existsSync(
    path.join(process.cwd(), "nginx", "buildora-gpu.conf")
  );
  const nginxBinaryPath = findInstalledNginxBinary();

  let gpuReachable = false;
  let gpuModels: string[] = [];
  let gatewayReachable = false;
  let gatewayEngine: GatewayDiagnostics["gatewayEngine"] = "offline";

  if (!isServerlessRuntime()) {
    try {
      const r = await fetch(`${gpuUpstreamUrl}/v1/models`, {
        cache: "no-store",
        signal: AbortSignal.timeout(1500),
      });
      if (r.ok) {
        gpuReachable = true;
        const j = (await r.json()) as {
          data?: Array<{ id?: string }>;
          models?: Array<{ model?: string; name?: string }>;
        };
        gpuModels = Array.from(
          new Set(
            [
              ...(j.data ?? []).map((m) => m.id || ""),
              ...(j.models ?? []).map((m) => m.model || m.name || ""),
            ].filter(Boolean)
          )
        );
      }
    } catch {
      // GPU offline
    }

    try {
      const gwRes = await fetch(`http://127.0.0.1:${gatewayPort}/health`, {
        cache: "no-store",
        signal: AbortSignal.timeout(1500),
      });
      if (gwRes.ok) {
        gatewayReachable = true;
        const headerEngine = gwRes.headers.get("x-gateway-engine");
        const body = (await gwRes.json().catch(() => ({}))) as { engine?: string };
        const engineRaw = headerEngine || body.engine || "";
        gatewayEngine = engineRaw.includes("nginx") ? "nginx" : "buildora-node-proxy";
      }
    } catch {
      // Gateway offline
    }
  }

  let parsedGpuPort = 8090;
  try {
    parsedGpuPort = Number(new URL(gpuUpstreamUrl).port || 8090);
  } catch {
    parsedGpuPort = 8090;
  }

  return {
    serverless: isServerlessRuntime(),
    gpuPort: parsedGpuPort,
    gpuReachable,
    gpuModels,
    gpuTrainingBusy: Boolean(lock),
    gpuTrainingPid: lock?.pid ?? null,
    gatewayPort,
    gatewayReachable,
    gatewayEngine,
    nginxBinaryPath,
    nginxConfigExists,
  };
}

export async function startNodeGatewayDaemon(): Promise<{
  started: boolean;
  pid?: number;
  port: number;
  error?: string;
}> {
  if (isServerlessRuntime()) {
    return {
      started: false,
      port: 8088,
      error: "Local reverse-proxy daemons run only on your local GPU workstation.",
    };
  }

  const { gatewayPort, gpuUpstreamUrl } = resolveGatewayConfig();
  const existing = await getGatewayDiagnostics();
  if (existing.gatewayReachable) {
    return { started: true, port: gatewayPort };
  }

  const scriptPath = path.join(process.cwd(), "scripts", "start-gpu-gateway.mjs");
  if (!fs.existsSync(scriptPath)) {
    return { started: false, port: gatewayPort, error: "Gateway script not found." };
  }

  const appPort = process.env.PORT || "3000";
  const child = spawn(process.execPath, [scriptPath], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      GATEWAY_PORT: String(gatewayPort),
      GATEWAY_HOST: process.env.GATEWAY_HOST || "0.0.0.0",
      GPU_UPSTREAM_URL: gpuUpstreamUrl,
      BUILDORA_APP_URL: `http://127.0.0.1:${appPort}`,
    },
    stdio: "ignore",
    windowsHide: true,
    detached: true,
  });
  child.unref();
  globalThis.__buildoraGatewayChild = child;

  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    const diag = await getGatewayDiagnostics();
    if (diag.gatewayReachable) {
      return { started: true, pid: child.pid, port: gatewayPort };
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  return {
    started: false,
    port: gatewayPort,
    error: `Timed out waiting for GPU API Gateway on port ${gatewayPort}.`,
  };
}

export function stopNodeGatewayDaemon(): boolean {
  const child = globalThis.__buildoraGatewayChild;
  if (child && !child.killed) {
    try {
      child.kill();
    } catch {
      // ignore
    }
    globalThis.__buildoraGatewayChild = undefined;
  }

  const statePath = path.join(process.cwd(), ".buildora-models", ".gateway-state.json");
  if (!fs.existsSync(statePath)) return false;
  try {
    const raw = JSON.parse(fs.readFileSync(statePath, "utf8")) as GatewayStateFile;
    if (typeof raw.pid === "number" && raw.pid > 0) {
      try {
        process.kill(raw.pid);
      } catch {
        // already stopped
      }
    }
    fs.unlinkSync(statePath);
    return true;
  } catch {
    return false;
  }
}
