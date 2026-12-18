"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Rocket, CheckCircle2, RotateCcw, Plus, ExternalLink, Lock } from "lucide-react";

interface DeploymentRow {
  id: string;
  provider: string;
  environment: string;
  status: string;
  approved_by_user: boolean;
  deployment_url: string | null;
  build_logs: string;
  env_var_keys: string[];
  created_at: string;
}

export default function DeploymentsPage() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState("");
  const [deployments, setDeployments] = useState<DeploymentRow[]>([]);

  const [provider, setProvider] = useState<"local-sandbox" | "vercel" | "github">("local-sandbox");
  const [environment, setEnvironment] = useState<"preview" | "production">("production");
  const [envPairs, setEnvPairs] = useState<Array<{ key: string; value: string }>>([]);
  const [newKey, setNewKey] = useState("");
  const [newVal, setNewVal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDeployments = useCallback(async (pid: string) => {
    if (!pid) return;
    const res = await fetch(`/api/projects/${pid}/deployments`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setDeployments(data.deployments ?? []);
    }
  }, []);

  useEffect(() => {
    fetch("/api/projects", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = d.projects ?? [];
        setProjects(list);
        if (list[0]?.id) setProjectId(list[0].id);
      });
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadDeployments(projectId);
    });
    return () => {
      active = false;
    };
  }, [projectId, loadDeployments]);

  const stageDeployment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setError(null);
    const res = await fetch(`/api/projects/${projectId}/deployments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        provider,
        environment,
        envVars: envPairs,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to stage deployment");
      return;
    }
    setEnvPairs([]);
    await loadDeployments(projectId);
  };

  const approveAndDeploy = async (deploymentId: string) => {
    if (!window.confirm("Approve and execute this deployment?")) return;
    setBusyId(deploymentId);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/deployments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", deploymentId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Deployment failed");
      }
      await loadDeployments(projectId);
    } finally {
      setBusyId(null);
    }
  };

  const rollbackDeployment = async (deploymentId: string) => {
    if (!window.confirm("Rollback this deployment?")) return;
    setBusyId(deploymentId);
    try {
      await fetch(`/api/projects/${projectId}/deployments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rollback", deploymentId }),
      });
      await loadDeployments(projectId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/15 pb-5">
        <div>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / VERCEL · GITHUB · RUNTIME SANDBOX
          </p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
            DEPLOYMENT MANAGER
          </h1>
        </div>
        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="bg-[#F6F4EF] border border-[#141414]/20 px-3 py-2 text-xs font-medium"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 border border-[#6F0D10] bg-[#6F0D10]/10 text-xs text-[#6F0D10] font-mono">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stage Deployment Config */}
        <form
          onSubmit={stageDeployment}
          className="lg:col-span-5 bg-[#F6F4EF] border border-[#141414]/15 p-6 space-y-4"
        >
          <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
            <Rocket className="w-4 h-4 text-[#6F0D10]" />
            STAGE NEW DEPLOYMENT
          </h2>
          <p className="text-xs text-[#5C5953]">
            Deployments require explicit approval before executing. Environment variable values are
            encrypted and never returned in logs or browser responses.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono-label text-[10px] uppercase mb-1">Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as typeof provider)}
                className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
              >
                <option value="local-sandbox">Buildora Runtime Sandbox</option>
                <option value="vercel">Vercel Cloud API</option>
                <option value="github">GitHub Release Target</option>
              </select>
            </div>
            <div>
              <label className="block font-mono-label text-[10px] uppercase mb-1">
                Environment
              </label>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as typeof environment)}
                className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
              >
                <option value="production">Production</option>
                <option value="preview">Preview</option>
              </select>
            </div>
          </div>

          {/* Environment Variables Adder */}
          <div className="space-y-2 pt-2 border-t border-[#141414]/10">
            <label className="block font-mono-label text-[10px] uppercase flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-[#6F0D10]" />
              Environment Variables (Encrypted)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="KEY_NAME"
                className="w-1/2 bg-white border border-[#141414]/20 px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                type="password"
                value={newVal}
                onChange={(e) => setNewVal(e.target.value)}
                placeholder="Secret value"
                className="w-1/2 bg-white border border-[#141414]/20 px-2.5 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newKey.trim()) return;
                  setEnvPairs((prev) => [...prev, { key: newKey.trim(), value: newVal }]);
                  setNewKey("");
                  setNewVal("");
                }}
                className="px-2.5 bg-[#141414] text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {envPairs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {envPairs.map((p, i) => (
                  <span
                    key={i}
                    className="text-[10px] font-mono bg-white border border-[#141414]/20 px-2 py-0.5"
                  >
                    {p.key}=••••
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!projectId}
            className="w-full bg-[#0D343E] hover:bg-[#141414] text-white py-3 font-mono-label text-xs uppercase tracking-[0.14em] cursor-pointer"
          >
            Stage Deployment for Approval
          </button>
        </form>

        {/* Deployment History */}
        <div className="lg:col-span-7 bg-[#F6F4EF] border border-[#141414]/15">
          <div className="px-5 py-4 border-b border-[#141414]/12">
            <h2 className="font-display text-2xl font-bold uppercase">
              DEPLOYMENT HISTORY &amp; BUILD LOGS
            </h2>
          </div>

          {deployments.length === 0 ? (
            <p className="p-8 text-xs text-[#5C5953]">No deployments staged for this project yet.</p>
          ) : (
            <div className="divide-y divide-[#141414]/12">
              {deployments.map((d) => (
                <div key={d.id} className="p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono-label text-[10px] uppercase">
                      <span className="px-2 py-0.5 bg-[#0D343E] text-white">{d.provider}</span>
                      <span className="px-2 py-0.5 border border-[#141414]/20">{d.environment}</span>
                      <span
                        className={`px-2 py-0.5 font-bold ${
                          d.status === "live"
                            ? "bg-emerald-700 text-white"
                            : d.status === "pending_approval"
                            ? "bg-[#6F0D10] text-white"
                            : "bg-black/10"
                        }`}
                      >
                        {d.status.replace("_", " ")}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#5C5953]">
                      {new Date(d.created_at).toLocaleString()}
                    </span>
                  </div>

                  {Array.isArray(d.env_var_keys) && d.env_var_keys.length > 0 && (
                    <p className="font-mono text-[10px] text-[#5C5953]">
                      Env Keys Configured: {d.env_var_keys.join(", ")}
                    </p>
                  )}

                  <pre className="bg-[#141414] text-[#EFECE6] p-3 font-mono text-[10px] whitespace-pre-wrap max-h-32 overflow-y-auto">
                    {d.build_logs}
                  </pre>

                  <div className="flex flex-wrap items-center gap-2">
                    {d.status === "pending_approval" && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => void approveAndDeploy(d.id)}
                        className="inline-flex items-center gap-1.5 bg-[#6F0D10] text-white px-4 py-2 font-mono-label text-[10px] uppercase cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {busyId === d.id ? "DEPLOYING..." : "Approve & Deploy"}
                      </button>
                    )}

                    {d.deployment_url && d.status === "live" && (
                      <a
                        href={d.deployment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 border border-[#141414]/25 bg-white px-3 py-2 font-mono-label text-[10px] uppercase hover:bg-[#141414] hover:text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Live URL
                      </a>
                    )}

                    {d.status === "live" && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => void rollbackDeployment(d.id)}
                        className="inline-flex items-center gap-1.5 border border-[#6F0D10]/40 text-[#6F0D10] px-3 py-2 font-mono-label text-[10px] uppercase cursor-pointer hover:bg-[#6F0D10] hover:text-white"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Rollback
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
