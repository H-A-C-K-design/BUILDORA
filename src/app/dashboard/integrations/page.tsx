"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Plug, CheckCircle2, Trash2, AlertCircle } from "lucide-react";

interface ProviderRow {
  provider: "gemini" | "openai" | "anthropic" | "github" | "vercel" | "supabase";
  name: string;
  envConfigured: boolean;
  record: {
    status: string;
    account_label: string | null;
    last_verified_at: string | null;
  } | null;
}

export default function IntegrationsPage() {
  const [providers, setProviders] = useState<ProviderRow[]>([]);
  const [cloudHost, setCloudHost] = useState<string | null>(null);
  const [encryptionConfigured, setEncryptionConfigured] = useState(true);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const loadIntegrations = useCallback(async () => {
    const res = await fetch("/api/integrations", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProviders(data.providers ?? []);
      setCloudHost(data.cloudHost ?? null);
      setEncryptionConfigured(data.encryptionConfigured !== false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadIntegrations();
    });
    return () => {
      active = false;
    };
  }, [loadIntegrations]);

  const handleSave = async (provider: string) => {
    const apiKey = inputs[provider]?.trim();
    if (!apiKey) return;
    setSaving(provider);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey,
          accountLabel: labels[provider]?.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed");
        return;
      }
      setInputs((prev) => ({ ...prev, [provider]: "" }));
      setMsg(`Verified and encrypted ${provider.toUpperCase()} credentials.`);
      await loadIntegrations();
    } finally {
      setSaving(null);
    }
  };

  const handleDisconnect = async (provider: string) => {
    await fetch(`/api/integrations?provider=${provider}`, { method: "DELETE" });
    await loadIntegrations();
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="border-b border-[#141414]/15 pb-5">
        <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
          / ENCRYPTED PROVIDER CREDENTIALS &amp; ENV STATUS
        </p>
        <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
          INTEGRATIONS
        </h1>
        <p className="text-xs text-[#141414]/70 mt-1">
          Saving a verified key here overrides server environment variables for your account immediately.
        </p>
      </div>

      {!encryptionConfigured && (
        <div className="p-3 border border-amber-700/40 bg-amber-50 text-xs text-amber-900">
          <strong>ENCRYPTION_KEY missing on {cloudHost || "this server"}:</strong> Set a 32+ character{" "}
          <code className="font-mono">ENCRYPTION_KEY</code> in Environment Variables to encrypt and save keys here.
        </div>
      )}

      {msg && (
        <div className="p-3 border border-emerald-700 bg-emerald-50 text-xs text-emerald-800">
          {msg}
        </div>
      )}
      {error && (
        <div className="p-3 border border-[#6F0D10] bg-[#6F0D10]/10 text-xs text-[#6F0D10] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {providers.map((p) => {
          const isConnected = p.envConfigured || p.record?.status === "connected";
          return (
            <div
              key={p.provider}
              className="bg-[#F6F4EF] border border-[#141414]/15 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Plug className="w-4 h-4 text-[#6F0D10]" />
                  <h2 className="font-display text-2xl font-bold uppercase">{p.name}</h2>
                </div>
                <span
                  className={`font-mono-label text-[10px] uppercase px-2.5 py-1 ${
                    isConnected ? "bg-emerald-700 text-white" : "bg-[#141414]/10 text-[#5C5953]"
                  }`}
                >
                  {p.record?.status === "connected"
                    ? "CONNECTED (OVERRIDE)"
                    : p.envConfigured
                    ? cloudHost
                      ? `${cloudHost.toUpperCase()} ENV SET`
                      : "ENV.LOCAL ACTIVE"
                    : "NOT CONFIGURED"}
                </span>
              </div>

              {p.record?.account_label && (
                <p className="text-xs font-mono text-[#0D343E] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Saved Account: {p.record.account_label}
                </p>
              )}

              <div className="space-y-2">
                <input
                  type="password"
                  value={inputs[p.provider] ?? ""}
                  onChange={(e) =>
                    setInputs((prev) => ({ ...prev, [p.provider]: e.target.value }))
                  }
                  placeholder={`Enter ${p.name} API Key / Token`}
                  className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs font-mono"
                />
                <input
                  type="text"
                  value={labels[p.provider] ?? ""}
                  onChange={(e) =>
                    setLabels((prev) => ({ ...prev, [p.provider]: e.target.value }))
                  }
                  placeholder="Optional label (e.g. Production Workspace)"
                  className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving === p.provider || !inputs[p.provider]?.trim()}
                  onClick={() => void handleSave(p.provider)}
                  className="flex-1 bg-[#0D343E] hover:bg-[#141414] disabled:opacity-40 text-white py-2.5 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer"
                >
                  {saving === p.provider ? "VERIFYING..." : "Verify & Save Encrypted"}
                </button>
                {p.record?.status === "connected" && (
                  <button
                    type="button"
                    onClick={() => void handleDisconnect(p.provider)}
                    className="p-2.5 border border-[#6F0D10]/30 text-[#6F0D10] hover:bg-[#6F0D10] hover:text-white cursor-pointer"
                    title="Disconnect"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
