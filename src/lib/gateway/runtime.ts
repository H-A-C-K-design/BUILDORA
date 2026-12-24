import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  getActiveTrainingLock,
  getCloudHostPlatform,
  isLoopbackUrl,
  isServerlessRuntime,
  type CloudHostPlatform,
} from "@/lib/ai/local-runtime";
import { resolveUserGpuTunnel } from "@/lib/ai/gpu-tunnel";

export interface GatewayStateFile {
  pid?: number;
  port?: number;
  gpuUpstream?: string;
  startedAt?: string;
}

export interface GatewayDiagnostics {
  serverless: boolean;
  cloudHost: CloudHostPlatform | null;
  gpuPort: number;
  gpuReachable: boolean;
  gpuModels: string[];
  gpuTrainingBusy: boolean;
  gpuTrainingPid: number | null;
  gatewayPort: number;
  gatewayReachable: boolean;
  gatewayEngine: "nginx" | "buildora-node-proxy" | "remote-tunnel" | "offline";
  nginxBinaryPath: string | null;
  nginxConfigExists: boolean;
  remoteTunnelConfigured: boolean;
  remoteTunnelUrl: string | null;
  remoteTunnelError: string | null;
  cloudflaredAvailable: boolean;
  localTunnelUrl: string | null;
}

declare global {
  var __buildoraGatewayChild: ChildProcess | undefined;
  var __buildoraTunnelChild: ChildProcess | undefined;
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
    (!isServerlessRuntime() ? "http://127.0.0.1:8090/v1" : "");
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

export async function getGatewayDiagnostics(userId?: string): Promise<GatewayDiagnostics> {
  const { gatewayPort, gpuUpstreamUrl } = resolveGatewayConfig();
  const cloudHost = getCloudHostPlatform();
  const lock = isServerlessRuntime() ? null : getActiveTrainingLock();
  const nginxConfigExists = fs.existsSync(
    path.join(process.cwd(), "nginx", "buildora-gpu.conf")
  );
  const nginxBinaryPath = findInstalledNginxBinary();

  const savedTunnel = isServerlessRuntime() ? await resolveUserGpuTunnel(userId) : null;
  const remoteBase =
    savedTunnel?.baseUrl ||
    (gpuUpstreamUrl && !isLoopbackUrl(gpuUpstreamUrl) ? `${gpuUpstreamUrl}/v1` : null);
  const remoteOrigin = remoteBase ? remoteBase.replace(/\/v1\/?$/, "") : null;
  const localTunnelState = isServerlessRuntime() ? null : getLocalTunnelState();
  const cloudflaredAvailable = isServerlessRuntime() ? false : Boolean(findCloudflaredBinary());

  let gpuReachable = false;
  let gpuModels: string[] = [];
  let gatewayReachable = false;
  let gatewayEngine: GatewayDiagnostics["gatewayEngine"] = "offline";
  let remoteTunnelError: string | null = null;

  const targetModelsUrl = remoteBase
    ? `${remoteBase}/models`
    : gpuUpstreamUrl
    ? `${gpuUpstreamUrl}/v1/models`
    : "";

  if (targetModelsUrl) {
    try {
      const headers: Record<string, string> = {};
      if (savedTunnel?.apiKey) {
        headers.Authorization = `Bearer ${savedTunnel.apiKey}`;
      }
      const r = await fetch(targetModelsUrl, {
        cache: "no-store",
        headers,
        signal: AbortSignal.timeout(3000),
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
        if (remoteOrigin) {
          gatewayReachable = true;
          gatewayEngine = "remote-tunnel";
        }
      } else if (remoteOrigin) {
        remoteTunnelError = `Remote GPU tunnel returned HTTP ${r.status}`;
      }
    } catch (err) {
      if (remoteOrigin) {
        remoteTunnelError = `Tunnel unreachable (${err instanceof Error ? err.message : "offline"})`;
      }
    }
  }

  if (remoteOrigin) {
    try {
      const gwRes = await fetch(`${remoteOrigin}/health`, {
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      });
      if (gwRes.ok) {
        gatewayReachable = true;
        const body = (await gwRes.json().catch(() => ({}))) as {
          engine?: string;
          gpuOnline?: boolean;
          models?: string[];
        };
        const headerEngine = gwRes.headers.get("x-gateway-engine") || body.engine || "";
        gatewayEngine = headerEngine.includes("nginx") ? "nginx" : "remote-tunnel";
        if (body.gpuOnline && Array.isArray(body.models) && body.models.length > 0) {
          gpuReachable = true;
          gpuModels = Array.from(new Set([...gpuModels, ...body.models]));
        }
      }
    } catch {
      // Optional /health endpoint on direct llama-server tunnels may be absent
    }
  } else if (!isServerlessRuntime()) {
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
    parsedGpuPort = gpuUpstreamUrl ? Number(new URL(gpuUpstreamUrl).port || 8090) : 8090;
  } catch {
    parsedGpuPort = 8090;
  }

  return {
    serverless: isServerlessRuntime(),
    cloudHost,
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
    remoteTunnelConfigured: Boolean(remoteBase),
    remoteTunnelUrl: remoteBase,
    remoteTunnelError,
    cloudflaredAvailable,
    localTunnelUrl: localTunnelState?.url ?? null,
  };
}

export function findCloudflaredBinary(): string | null {
  if (isServerlessRuntime()) return null;
  const candidates = [
    process.env.CLOUDFLARED_BIN?.trim() || "",
    "C:\\Program Files (x86)\\cloudflared\\cloudflared.exe",
    "C:\\Program Files\\cloudflared\\cloudflared.exe",
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

export function getLocalTunnelState(): { url: string; pid: number } | null {
  const statePath = path.join(process.cwd(), ".buildora-models", ".tunnel-state.json");
  if (!fs.existsSync(statePath)) return null;
  try {
    const data = JSON.parse(fs.readFileSync(statePath, "utf8")) as { pid?: number; url?: string };
    if (typeof data.pid !== "number" || !data.url) return null;
    try {
      process.kill(data.pid, 0);
      return { pid: data.pid, url: data.url };
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "EPERM") return { pid: data.pid, url: data.url };
      fs.unlinkSync(statePath);
      return null;
    }
  } catch {
    return null;
  }
}

export async function startCloudflaredTunnelDaemon(opts?: {
  token?: string;
  publicUrl?: string;
}): Promise<{
  started: boolean;
  url?: string;
  error?: string;
}> {
  if (isServerlessRuntime()) {
    return { started: false, error: "Cloudflare tunnel runs on your local GPU PC." };
  }
  const existing = getLocalTunnelState();
  if (existing && !opts?.token) {
    return { started: true, url: existing.url };
  }
  if (!findCloudflaredBinary()) {
    return {
      started: false,
      error: "cloudflared.exe is not installed. Run: winget install Cloudflare.cloudflared",
    };
  }
  const scriptPath = path.join(process.cwd(), "scripts", "start-cloudflared-tunnel.mjs");
  const { gatewayPort } = resolveGatewayConfig();
  const child = spawn(process.execPath, [scriptPath], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      GATEWAY_PORT: String(gatewayPort),
      ...(opts?.token ? { CLOUDFLARE_TUNNEL_TOKEN: opts.token } : {}),
      ...(opts?.publicUrl ? { CLOUDFLARE_TUNNEL_PUBLIC_URL: opts.publicUrl } : {}),
    },
    stdio: "ignore",
    windowsHide: true,
    detached: true,
  });
  child.unref();
  globalThis.__buildoraTunnelChild = child;

  const deadline = Date.now() + 18_000;
  while (Date.now() < deadline) {
    const st = getLocalTunnelState();
    if (st?.url) {
      return { started: true, url: st.url };
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return { started: false, error: "Timed out waiting for Cloudflare Tunnel URL." };
}

export function stopCloudflaredTunnelDaemon(): boolean {
  const child = globalThis.__buildoraTunnelChild;
  if (child && !child.killed) {
    try {
      child.kill();
    } catch {
      // ignore
    }
    globalThis.__buildoraTunnelChild = undefined;
  }
  const st = getLocalTunnelState();
  if (st?.pid) {
    try {
      process.kill(st.pid);
    } catch {
      // ignore
    }
  }
  const statePath = path.join(process.cwd(), ".buildora-models", ".tunnel-state.json");
  if (fs.existsSync(statePath)) {
    try {
      fs.unlinkSync(statePath);
    } catch {
      // ignore
    }
    return true;
  }
  return Boolean(st);
}

export async function startNodeGatewayDaemon(): Promise<{
  started: boolean;
  pid?: number;
  port: number;
  error?: string;
}> {
  const cloudPlatform = getCloudHostPlatform();
  if (cloudPlatform) {
    return {
      started: false,
      port: 8088,
      error: `Local reverse-proxy daemons cannot spawn inside ${cloudPlatform} cloud containers. Run 'npm run gateway:all' on your GPU PC and connect its HTTPS tunnel URL below.`,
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
