"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Key,
  Server,
  Cpu,
  Download,
  Copy,
  Check,
  Trash2,
  Power,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  Terminal,
  Plus,
  Globe,
} from "lucide-react";

interface GatewayDiagnostics {
  serverless: boolean;
  cloudHost: string | null;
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

interface PartnerCredential {
  id: string;
  label: string;
  partner_name: string | null;
  key_prefix: string;
  allowed_models: string[];
  rate_limit_rpm: number;
  requests_used: number;
  active: boolean;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

export default function ApiGatewayPage() {
  const [diag, setDiag] = useState<GatewayDiagnostics | null>(null);
  const [keys, setKeys] = useState<PartnerCredential[]>([]);
  const [gatewayPublicUrl, setGatewayPublicUrl] = useState("http://localhost:8088/v1");
  const [selectedModel, setSelectedModel] = useState("buildora-web-1.5b-local");
  const [tunnelUrlInput, setTunnelUrlInput] = useState("");
  const [tunnelKeyInput, setTunnelKeyInput] = useState("");
  const [cfTokenInput, setCfTokenInput] = useState("");
  const [cfPublicUrlInput, setCfPublicUrlInput] = useState("");

  const [label, setLabel] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [rateLimitRpm, setRateLimitRpm] = useState(30);
  const [expiresInDays, setExpiresInDays] = useState<string>("");
  const [allowTrained, setAllowTrained] = useState(true);
  const [allowBase7b, setAllowBase7b] = useState(true);

  const [freshRawKey, setFreshRawKey] = useState<string | null>(null);
  const [embedFreshKeyInZip, setEmbedFreshKeyInZip] = useState(true);
  const [snippetTab, setSnippetTab] = useState<"curl" | "sdk" | "openai" | "widget" | "mcp">("curl");

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [gwRes, keysRes] = await Promise.all([
        fetch("/api/gateway/status", { cache: "no-store" }),
        fetch("/api/keys", { cache: "no-store" }),
      ]);
      if (gwRes.ok) {
        const gwJson = await gwRes.json();
        const nextDiag = (gwJson.diagnostics ?? null) as GatewayDiagnostics | null;
        setDiag(nextDiag);
        if (nextDiag?.remoteTunnelUrl) {
          setTunnelUrlInput((prev) => prev || nextDiag.remoteTunnelUrl!.replace(/\/v1\/?$/, ""));
        }
        const preferredBaseUrl =
          nextDiag?.remoteTunnelUrl ||
          (nextDiag?.localTunnelUrl ? `${nextDiag.localTunnelUrl}/v1` : null) ||
          (nextDiag?.serverless && typeof window !== "undefined"
            ? `${window.location.origin}/api/v1`
            : gwJson.config?.gatewayPublicUrl);
        if (preferredBaseUrl) {
          setGatewayPublicUrl((prev) =>
            prev === "http://localhost:8088/v1" ? preferredBaseUrl : prev
          );
        }
      }
      if (keysRes.ok) {
        const keysJson = await keysRes.json();
        setKeys(keysJson.keys ?? []);
      }
    } catch {
      setError("Failed loading API Gateway telemetry.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadAll();
    });
    return () => {
      active = false;
    };
  }, [loadAll]);

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const runGatewayAction = async (
    action:
      | "start-gateway"
      | "stop-gateway"
      | "start-gpu"
      | "start-all"
      | "save-tunnel"
      | "clear-tunnel"
      | "start-tunnel"
      | "stop-tunnel"
  ) => {
    setBusyAction(action);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/gateway/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          model: selectedModel,
          ...(action === "save-tunnel"
            ? { tunnelUrl: tunnelUrlInput.trim(), tunnelApiKey: tunnelKeyInput.trim() || undefined }
            : action === "start-tunnel" && cfTokenInput.trim()
            ? {
                cloudflareToken: cfTokenInput.trim(),
                cloudflarePublicUrl: cfPublicUrlInput.trim() || undefined,
              }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gateway action failed.");
        return;
      }
      if (json.results?.gpuError) {
        setError(String(json.results.gpuError));
      } else if (action === "save-tunnel") {
        setTunnelKeyInput("");
        const reachable = Boolean(json.diagnostics?.gpuReachable);
        setNotice(
          reachable
            ? "Connected to your remote GPU tunnel cleanly!"
            : `Saved remote tunnel URL (${json.diagnostics?.remoteTunnelError || "waiting for PC gateway online"}).`
        );
      } else if (action === "clear-tunnel") {
        setTunnelUrlInput("");
        setNotice("Cleared saved remote GPU tunnel.");
      } else {
        setNotice(`Executed ${action} cleanly.`);
      }
      setDiag(json.diagnostics ?? null);
      if (json.diagnostics?.remoteTunnelUrl) {
        setGatewayPublicUrl(json.diagnostics.remoteTunnelUrl);
      } else if (json.diagnostics?.localTunnelUrl) {
        setGatewayPublicUrl(`${json.diagnostics.localTunnelUrl}/v1`);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    const allowedModels: string[] = [];
    if (allowTrained) allowedModels.push("buildora-web-1.5b-local");
    if (allowBase7b) allowedModels.push("qwen2.5-coder-7b-local");
    if (allowedModels.length === 0) allowedModels.push("*");

    setBusyAction("create-key");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: label.trim(),
          partnerName: partnerName.trim() || undefined,
          allowedModels,
          rateLimitRpm,
          expiresInDays: expiresInDays.trim() ? Number(expiresInDays) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed creating API credential.");
        return;
      }
      setFreshRawKey(json.rawKey ?? null);
      setLabel("");
      setPartnerName("");
      setNotice("Created partner API credential. Copy and share it securely — it is only shown once.");
      await loadAll();
    } finally {
      setBusyAction(null);
    }
  };

  const toggleKeyActive = async (item: PartnerCredential) => {
    setError(null);
    const res = await fetch(`/api/keys/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !item.active }),
    });
    if (res.ok) {
      await loadAll();
    } else {
      const j = await res.json().catch(() => ({}));
      setError(j.error || "Failed updating credential state.");
    }
  };

  const deleteKey = async (id: string) => {
    setError(null);
    const res = await fetch(`/api/keys/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadAll();
    }
  };

  const handleDownloadPluginZip = async () => {
    setBusyAction("download-zip");
    setError(null);
    try {
      const res = await fetch("/api/plugin/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gatewayUrl: gatewayPublicUrl.trim(),
          model: selectedModel,
          apiKey: embedFreshKeyInZip && freshRawKey ? freshRawKey : undefined,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || "Failed generating plugin archive.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "buildora-gpu-plugin.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice("Exported buildora-gpu-plugin.zip ready to share with another developer.");
    } finally {
      setBusyAction(null);
    }
  };

  const cleanBaseUrl = gatewayPublicUrl.trim().replace(/\/+$/, "") || "http://localhost:8088/v1";
  const pluginHostOrigin = cleanBaseUrl.replace(/\/v1\/?$/, "");
  const exampleKey = freshRawKey || "bld_live_YOUR_ISSUED_KEY";

  const snippets: Record<typeof snippetTab, string> = {
    curl: `curl -s ${cleanBaseUrl}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${exampleKey}" \\
  -d '{
    "model": "${selectedModel}",
    "messages": [{"role": "user", "content": "Create a responsive hero component"}]
  }'`,
    sdk: `import { createBuildoraGpuClient } from "./sdk/buildora-gpu-client.mjs";

const client = createBuildoraGpuClient({
  baseUrl: "${cleanBaseUrl}",
  apiKey: "${exampleKey}",
  model: "${selectedModel}",
});

const code = await client.generateWebsite("Create an ecommerce landing page with reveal animations.");`,
    openai: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${cleanBaseUrl}",
  apiKey: "${exampleKey}",
});

const res = await client.chat.completions.create({
  model: "${selectedModel}",
  messages: [{ role: "user", content: "Build a dashboard card in React" }],
});`,
    widget: `<script src="${pluginHostOrigin}/plugin/widget.js"></script>
<script>
  BuildoraWidget.mount({
    baseUrl: "${cleanBaseUrl}",
    apiKey: "${exampleKey}",
    model: "${selectedModel}"
  });
</script>`,
    mcp: `{
  "mcpServers": {
    "buildora-gpu-gateway": {
      "command": "node",
      "args": ["./mcp-server.mjs"],
      "env": {
        "BUILDORA_API_URL": "${cleanBaseUrl}",
        "BUILDORA_API_KEY": "${exampleKey}",
        "BUILDORA_MODEL": "${selectedModel}"
      }
    }
  }
}`,
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="border-b border-[#E5E7EB] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / NGINX + GPU API CREDENTIALS &amp; PARTNER PLUGIN
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#111827]">
            GPU API Gateway &amp; Shareable Plugin
          </h1>
          <p className="text-xs text-[#6B7280] mt-1">
            Expose your RTX GPU LLM behind NGINX/reverse-proxy authentication, issue revocable partner API keys, and export an installable plugin ZIP for other developers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Status
        </button>
      </div>

      {notice && (
        <div className="rounded-2xl p-3.5 border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl p-3.5 border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Server & Runtime Health Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-white border border-[#E5E7EB] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#111827]" />
              <h2 className="text-sm font-semibold text-[#111827]">
                GPU Inference Upstream (:{diag?.gpuPort ?? 8090})
              </h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                diag?.gpuTrainingBusy
                  ? "bg-amber-100 text-amber-800"
                  : diag?.gpuReachable
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-[#F3F4F6] text-[#6B7280]"
              }`}
            >
              {diag?.gpuTrainingBusy
                ? `Training Busy (PID ${diag.gpuTrainingPid})`
                : diag?.gpuReachable
                ? "GPU Online"
                : "Standby / Offline"}
            </span>
          </div>

          <p className="text-xs text-[#4B5563]">
            Active Models:{" "}
            <span className="font-mono text-[#111827]">
              {diag?.gpuModels?.length ? diag.gpuModels.join(", ") : "None loaded yet"}
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] px-3 py-2 text-xs font-mono text-[#111827]"
              aria-label="Default GPU Model"
            >
              <option value="buildora-web-1.5b-local">buildora-web-1.5b-local</option>
              <option value="qwen2.5-coder-7b-local">qwen2.5-coder-7b-local</option>
            </select>
            <button
              type="button"
              disabled={busyAction !== null || diag?.serverless}
              onClick={() => void runGatewayAction("start-gpu")}
              className="rounded-xl bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white px-4 py-2 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
            >
              <Power className="w-3.5 h-3.5" />
              {busyAction === "start-gpu"
                ? "Starting GPU..."
                : diag?.serverless
                ? "Local Spawn Unavailable on Cloud"
                : "Start GPU Model"}
            </button>
          </div>
          {diag?.serverless && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Running on <strong>{diag.cloudHost ?? "Cloud"}</strong> (no local GPU disk/GGUF files here). Start your GPU + proxy on your PC (<code className="font-mono">npm run gateway:all</code>) and link an HTTPS tunnel on the right to route requests from {diag.cloudHost ?? "cloud"} to your PC GPU.
            </p>
          )}
        </div>

        <div className="rounded-3xl bg-white border border-[#E5E7EB] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#111827]" />
              <h2 className="text-sm font-semibold text-[#111827]">
                {diag?.serverless
                  ? `Remote GPU Tunnel (${diag.cloudHost ?? "Cloud"} -> PC)`
                  : `NGINX / Reverse-Proxy Gateway (:${diag?.gatewayPort ?? 8088})`}
              </h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                diag?.gatewayReachable
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-[#F3F4F6] text-[#6B7280]"
              }`}
            >
              {diag?.gatewayReachable ? `Active (${diag.gatewayEngine})` : "Offline"}
            </span>
          </div>

          {diag?.serverless ? (
            <div className="space-y-2.5">
              <div className="text-[11px] text-[#4B5563] space-y-1 bg-[#FAFAFB] border border-[#E5E7EB] rounded-xl p-2.5">
                <p className="font-medium text-[#111827] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  Run on your Windows GPU PC, then paste the HTTPS URL below:
                </p>
                <p className="font-mono text-[10px] text-[#374151]">
                  1) npm run gateway:all &nbsp; 2) cloudflared tunnel --url http://localhost:8088
                </p>
              </div>
              <div className="space-y-2">
                <input
                  type="url"
                  value={tunnelUrlInput}
                  onChange={(e) => setTunnelUrlInput(e.target.value)}
                  placeholder="https://your-tunnel-url.trycloudflare.com"
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-mono"
                />
                <input
                  type="password"
                  value={tunnelKeyInput}
                  onChange={(e) => setTunnelKeyInput(e.target.value)}
                  placeholder="Optional partner API key if tunneling port 8088"
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-mono"
                />
              </div>
              {diag.remoteTunnelError && (
                <p className="text-[11px] text-rose-700">{diag.remoteTunnelError}</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null || !tunnelUrlInput.trim()}
                  onClick={() => void runGatewayAction("save-tunnel")}
                  className="rounded-xl bg-[#0D343E] hover:bg-[#111827] disabled:opacity-40 text-white px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  {busyAction === "save-tunnel" ? "Connecting..." : "Save & Connect Tunnel"}
                </button>
                {diag.remoteTunnelConfigured && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runGatewayAction("clear-tunnel")}
                    className="rounded-xl border border-[#E5E7EB] bg-white hover:bg-rose-50 hover:text-rose-700 px-3 py-2 text-xs font-medium cursor-pointer"
                  >
                    Disconnect Tunnel
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="text-[11px] text-[#4B5563] space-y-1">
                <p>
                  NGINX config:{" "}
                  <code className="font-mono text-[#111827]">nginx/buildora-gpu.conf</code> &amp;{" "}
                  <code className="font-mono text-[#111827]">nginx/docker-compose.yml</code>
                </p>
                {diag?.nginxBinaryPath && (
                  <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">
                    Native Windows <code className="font-mono">nginx.exe</code> detected at{" "}
                    <code className="font-mono">{diag.nginxBinaryPath.slice(0, 65)}...</code>. If Windows Smart App Control blocks unsigned Win32 <code className="font-mono">nginx.exe</code>, click Start GPU + Proxy Gateway below (signed Node.js proxy with identical routes) or run <code className="font-mono">docker compose -f nginx/docker-compose.yml up -d</code>.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void runGatewayAction("start-all")}
                  className="rounded-xl bg-[#0D343E] hover:bg-[#111827] disabled:opacity-40 text-white px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  {busyAction === "start-all" ? "Starting..." : "Start GPU + Proxy Gateway"}
                </button>
                {diag?.cloudflaredAvailable && !diag?.localTunnelUrl && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runGatewayAction("start-tunnel")}
                    className="rounded-xl bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white px-4 py-2 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {busyAction === "start-tunnel"
                      ? "Exposing HTTPS Tunnel..."
                      : "Expose Public HTTPS Tunnel & Link Render"}
                  </button>
                )}
                {diag?.cloudflaredAvailable && !diag?.localTunnelUrl && (
                <div className="space-y-2 rounded-xl bg-[#FAFAFB] border border-[#E5E7EB] p-2.5">
                  <p className="text-[11px] font-medium text-[#111827]">
                    Optional Named Cloudflare Tunnel (leave blank for instant quick HTTPS URL)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      value={cfTokenInput}
                      onChange={(e) => setCfTokenInput(e.target.value)}
                      placeholder="Named Tunnel Connector Token (eyJ...)"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-mono"
                    />
                    <input
                      type="url"
                      value={cfPublicUrlInput}
                      onChange={(e) => setCfPublicUrlInput(e.target.value)}
                      placeholder="Public route (e.g. https://gpu.yourdomain.com)"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-mono"
                    />
                  </div>
                </div>
              )}
              {diag?.localTunnelUrl && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runGatewayAction("stop-tunnel")}
                    className="rounded-xl border border-[#E5E7EB] bg-white hover:bg-rose-50 hover:text-rose-700 px-3 py-2 text-xs font-medium cursor-pointer"
                  >
                    Stop Public Tunnel
                  </button>
                )}
                {diag?.gatewayReachable && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runGatewayAction("stop-gateway")}
                    className="rounded-xl border border-[#E5E7EB] bg-white hover:bg-rose-50 hover:text-rose-700 px-3 py-2 text-xs font-medium cursor-pointer"
                  >
                    Stop Proxy
                  </button>
                )}
              </div>
              {diag?.cloudflaredAvailable && !diag?.localTunnelUrl && (
                <div className="space-y-2 rounded-xl bg-[#FAFAFB] border border-[#E5E7EB] p-2.5">
                  <p className="text-[11px] font-medium text-[#111827]">
                    Optional Named Cloudflare Tunnel (leave blank for instant quick HTTPS URL)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      value={cfTokenInput}
                      onChange={(e) => setCfTokenInput(e.target.value)}
                      placeholder="Named Tunnel Connector Token (eyJ...)"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-mono"
                    />
                    <input
                      type="url"
                      value={cfPublicUrlInput}
                      onChange={(e) => setCfPublicUrlInput(e.target.value)}
                      placeholder="Public route (e.g. https://gpu.yourdomain.com)"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-mono"
                    />
                  </div>
                </div>
              )}
              {diag?.localTunnelUrl && (
                <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 font-mono break-all">
                  Live Public HTTPS Gateway URL (auto-linked to Render): {diag.localTunnelUrl}/v1
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Issue Partner API Credentials */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleCreateKey}
          className="lg:col-span-5 rounded-3xl bg-white border border-[#E5E7EB] p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-[#6F0D10]" />
            <h2 className="text-sm font-semibold text-[#111827]">
              Issue Partner API Credential
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] font-medium text-[#374151] mb-1">
                Credential Label *
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Partner Frontend Plugin"
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:outline-none focus:border-[#111827]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#374151] mb-1">
                Recipient / Person Name
              </label>
              <input
                type="text"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="e.g. Alex / External Team"
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:outline-none focus:border-[#111827]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#374151] mb-1">
                  Rate Limit (req/min)
                </label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={rateLimitRpm}
                  onChange={(e) => setRateLimitRpm(Number(e.target.value) || 30)}
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#374151] mb-1">
                  Expires (days, blank = never)
                </label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 font-mono"
                />
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-[#374151] mb-1.5">
                Permitted GPU Models
              </span>
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowTrained}
                    onChange={(e) => setAllowTrained(e.target.checked)}
                  />
                  <span className="font-mono text-[11px]">buildora-web-1.5b-local</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowBase7b}
                    onChange={(e) => setAllowBase7b(e.target.checked)}
                  />
                  <span className="font-mono text-[11px]">qwen2.5-coder-7b-local</span>
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busyAction === "create-key" || !label.trim()}
            className="w-full rounded-xl bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {busyAction === "create-key" ? "Issuing Credential..." : "Generate API Key"}
          </button>

          {freshRawKey && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 space-y-2">
              <p className="text-[11px] font-semibold text-amber-900">
                New Secret API Key (shown once — save now)
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 break-all text-[#111827]">
                  {freshRawKey}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText("fresh-key", freshRawKey)}
                  className="p-2 rounded-lg bg-amber-900 text-white hover:bg-amber-800 cursor-pointer shrink-0"
                  title="Copy API key"
                >
                  {copiedId === "fresh-key" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Active Credentials Table */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-[#E5E7EB] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#111827]">
            Issued API Credentials ({keys.length})
          </h2>

          {keys.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#6B7280] border border-dashed border-[#E5E7EB] rounded-2xl">
              No API credentials created yet. Issue a key on the left to share GPU access with external users or plugins.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {keys.map((k) => (
                <div
                  key={k.id}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#111827]">{k.label}</span>
                      {k.partner_name && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[#4B5563]">
                          {k.partner_name}
                        </span>
                      )}
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          k.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {k.active ? "Active" : "Revoked"}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[#374151]">{k.key_prefix}</p>
                    <p className="text-[10px] text-[#6B7280]">
                      Models: {k.allowed_models.join(", ")} · {k.rate_limit_rpm} req/min ·{" "}
                      {k.requests_used} calls
                      {k.last_used_at ? ` · Last used ${new Date(k.last_used_at).toLocaleString()}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleKeyActive(k)}
                      className="rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] px-2.5 py-1.5 text-[11px] font-medium cursor-pointer"
                    >
                      {k.active ? "Revoke" : "Re-enable"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteKey(k.id)}
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                      title="Delete credential"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Shareable Plugin Bundle & Integration Snippets */}
      <div className="rounded-3xl bg-white border border-[#E5E7EB] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#111827]" />
              <h2 className="text-base font-semibold text-[#111827]">
                Distribute Plugin Bundle to External Users
              </h2>
            </div>
            <p className="text-xs text-[#6B7280]">
              Includes Antigravity/Cursor/Claude MCP Plugin (<code className="font-mono">plugin.json</code> + <code className="font-mono">mcp-server.mjs</code>), Node/TS SDK, embeddable HTML widget, and OpenAI-compatible examples.
            </p>
          </div>

          <button
            type="button"
            disabled={busyAction === "download-zip"}
            onClick={() => void handleDownloadPluginZip()}
            className="rounded-xl bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {busyAction === "download-zip" ? "Packaging ZIP..." : "Download Plugin (.zip)"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-[11px] font-medium text-[#374151] mb-1">
              Public / LAN Gateway Base URL (baked into exported ZIP)
            </label>
            <input
              type="text"
              value={gatewayPublicUrl}
              onChange={(e) => setGatewayPublicUrl(e.target.value)}
              placeholder="http://localhost:8088/v1 or https://api.yourdomain.com/v1"
              className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-mono"
            />
          </div>

          {freshRawKey && (
            <label className="inline-flex items-center gap-2 text-xs text-[#374151] pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={embedFreshKeyInZip}
                onChange={(e) => setEmbedFreshKeyInZip(e.target.checked)}
              />
              <span>Include freshly generated API key in exported <code className="font-mono">.env</code></span>
            </label>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["curl", "cURL"],
                ["sdk", "JS/TS SDK"],
                ["openai", "OpenAI SDK"],
                ["widget", "Website Widget"],
                ["mcp", "MCP / Antigravity"],
              ] as const
            ).map(([id, text]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSnippetTab(id)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                  snippetTab === id
                    ? "bg-[#111827] text-white"
                    : "bg-[#F3F4F6] text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                {text}
              </button>
            ))}
          </div>

          <div className="relative rounded-2xl bg-[#111827] text-[#F9FAFB] p-4 font-mono text-[11px] overflow-x-auto">
            <button
              type="button"
              onClick={() => void copyText("snippet", snippets[snippetTab])}
              className="absolute top-3 right-3 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[10px] inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedId === "snippet" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              Copy
            </button>
            <pre className="pr-16 whitespace-pre-wrap">{snippets[snippetTab]}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
