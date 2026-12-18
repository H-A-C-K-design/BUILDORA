"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  ArrowRight,
  FolderKanban,
  Activity,
  Rocket,
  Cpu,
  ShieldAlert,
  Sparkles,
  Database,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Reveal } from "@/components/home/RevealPrimitives";

interface OverviewData {
  user: { fullName: string; email: string; creditsRemaining: number };
  env: {
    databaseConfigured: boolean;
    geminiConfigured: boolean;
    openaiConfigured: boolean;
    anthropicConfigured: boolean;
    githubConfigured: boolean;
    vercelConfigured: boolean;
  };
  projects: Array<{
    id: string;
    name: string;
    description: string;
    application_type: string;
    framework: string;
    status: string;
    deployment_status: string;
    fileCount: number;
    last_activity_at: string;
  }>;
  activities: Array<{
    id: string;
    project_id: string;
    project_name: string;
    agent_name: string;
    status: string;
    summary: string;
    duration_ms: number | null;
    created_at: string;
  }>;
  deployments: Array<{
    id: string;
    project_id: string;
    project_name: string;
    provider: string;
    environment: string;
    status: string;
    deployment_url: string | null;
    created_at: string;
  }>;
  usage: {
    totalTokens: number;
    totalRequests: number;
    creditsSpent: number;
    creditsRemaining: number;
  };
  securitySummary: {
    openCritical: number;
    openHigh: number;
    totalOpen: number;
  };
}

export default function DashboardOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard/overview", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load overview");
        setData(json);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Error loading dashboard"));
  }, []);

  if (error) {
    return (
      <div className="p-6 border border-[#6F0D10] bg-[#6F0D10]/10 text-sm text-[#6F0D10]">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-20 text-center font-mono-label text-xs uppercase tracking-[0.18em] text-[#5C5953]">
        Loading Live Workspace Telemetry...
      </div>
    );
  }

  const aiReady = data.env.geminiConfigured || data.env.openaiConfigured || data.env.anthropicConfigured;

  return (
    <div className="space-y-7">
      {/* WELCOME HEADER */}
      <Reveal variant="curtain-up">
        <div className="bg-[#0D343E] text-[#EFECE6] p-6 md:p-8 border border-[#141414] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#EFECE6]/70">
              / STUDIO OVERVIEW · LIVE CLOUD FIRESTORE SESSION
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-bold uppercase tracking-tight">
              WELCOME BACK, {data.user.fullName}.
            </h1>
            <p className="text-xs text-[#EFECE6]/75 max-w-xl">
              Build full-stack web applications with specialized AI agents, live esbuild sandbox
              execution, PostgreSQL schema inspection, and automated vulnerability auditing.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/dashboard/projects/new"
              className="inline-flex items-center gap-3 bg-[#6F0D10] hover:bg-[#891115] text-white px-5 py-3.5 font-mono-label text-xs uppercase tracking-[0.14em] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>CREATE NEW PROJECT</span>
            </Link>
            <Link
              href="/dashboard/builder"
              className="inline-flex items-center gap-2 border border-white/30 hover:bg-white hover:text-[#141414] px-5 py-3.5 font-mono-label text-xs uppercase tracking-[0.14em] transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>OPEN AI BUILDER</span>
            </Link>
          </div>
        </div>
      </Reveal>

      {/* CONFIGURATION STATUS NOTICE IF MISSING GEMINI KEY */}
      {!aiReady && (
        <div className="border border-[#6F0D10] bg-[#6F0D10]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-xs">
            <AlertCircle className="w-4 h-4 text-[#6F0D10] shrink-0 mt-0.5" />
            <div>
              <p className="font-mono-label uppercase font-semibold text-[#6F0D10]">
                AI Model Key Not Configured Yet
              </p>
              <p className="text-[#4A4843]">
                Add <code className="font-mono bg-white px-1">GEMINI_API_KEY</code> to{" "}
                <code className="font-mono bg-white px-1">.env.local</code> or connect your Gemini /
                OpenAI provider under Integrations to execute AI Builder agents.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/integrations"
            className="shrink-0 bg-[#141414] text-white px-4 py-2 font-mono-label text-[10px] uppercase tracking-[0.14em]"
          >
            Configure Integrations →
          </Link>
        </div>
      )}

      {/* KPI STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Active Projects",
            value: data.projects.length,
            sub: `${data.projects.reduce((a, p) => a + p.fileCount, 0)} Total Files`,
            icon: FolderKanban,
            href: "/dashboard/projects",
          },
          {
            label: "AI Tokens Consumed",
            value: data.usage.totalTokens.toLocaleString(),
            sub: `${data.usage.totalRequests} Agent Runs`,
            icon: Cpu,
            href: "/dashboard/agents",
          },
          {
            label: "Deployments",
            value: data.deployments.length,
            sub: `${data.deployments.filter((d) => d.status === "live").length} Live`,
            icon: Rocket,
            href: "/dashboard/deployments",
          },
          {
            label: "Open Security Findings",
            value: data.securitySummary.totalOpen,
            sub: `${data.securitySummary.openCritical} Critical · ${data.securitySummary.openHigh} High`,
            icon: ShieldAlert,
            href: "/dashboard/security",
          },
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <Reveal key={card.label} variant="fade-rise" delayMs={i * 75}>
              <Link
                href={card.href}
                className="block bg-[#F6F4EF] border border-[#141414]/15 p-5 hover:border-[#6F0D10] transition-colors"
              >
                <div className="flex items-center justify-between text-[#5C5953] font-mono-label text-[10px] uppercase tracking-[0.14em] mb-3">
                  <span>{card.label}</span>
                  <Icon className="w-4 h-4 text-[#6F0D10]" />
                </div>
                <p className="font-display text-4xl font-bold">{card.value}</p>
                <p className="text-[11px] font-mono text-[#5C5953] mt-1">{card.sub}</p>
              </Link>
            </Reveal>
          );
        })}
      </div>

      {/* QUICK ACTIONS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "New Prompt Build", href: "/dashboard/projects/new", icon: Plus },
          { label: "Database Explorer", href: "/dashboard/database", icon: Database },
          { label: "Run Security Audit", href: "/dashboard/security", icon: ShieldAlert },
          { label: "Manage Integrations", href: "/dashboard/integrations", icon: CheckCircle2 },
        ].map((qa) => {
          const Icon = qa.icon;
          return (
            <Link
              key={qa.label}
              href={qa.href}
              className="flex items-center justify-between bg-[#EFECE6] border border-[#141414]/20 px-4 py-3 text-xs font-mono-label uppercase tracking-[0.1em] hover:bg-[#141414] hover:text-[#EFECE6] transition-colors"
            >
              <span className="flex items-center gap-2">
                <Icon className="w-3.5 h-3.5" />
                {qa.label}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          );
        })}
      </div>

      {/* MAIN GRID: RECENT PROJECTS + AGENT ACTIVITY + DEPLOYMENTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Projects */}
        <section className="lg:col-span-7 bg-[#F6F4EF] border border-[#141414]/15">
          <div className="px-5 py-4 border-b border-[#141414]/12 flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold uppercase">RECENT PROJECTS</h2>
            <Link
              href="/dashboard/projects"
              className="font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#6F0D10] hover:underline"
            >
              View All →
            </Link>
          </div>

          {data.projects.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-[#4A4843]">
                No projects exist in your Cloud Firestore workspace yet.
              </p>
              <Link
                href="/dashboard/projects/new"
                className="inline-flex items-center gap-2 bg-[#6F0D10] text-white px-5 py-2.5 font-mono-label text-xs uppercase tracking-[0.14em]"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Your First Project
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#141414]/10">
              {data.projects.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-white/60 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <Link
                        href={`/dashboard/projects/${p.id}/builder`}
                        className="font-semibold text-sm hover:text-[#6F0D10]"
                      >
                        {p.name}
                      </Link>
                      <span className="font-mono-label text-[10px] uppercase px-2 py-0.5 bg-[#0D343E] text-white">
                        {p.framework}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C5953] mt-0.5">
                      {p.application_type} · {p.fileCount} files · Deploy:{" "}
                      {p.deployment_status.replace("_", " ")}
                    </p>
                  </div>
                  <Link
                    href={`/dashboard/projects/${p.id}/builder`}
                    className="px-3 py-1.5 border border-[#141414]/20 font-mono-label text-[10px] uppercase tracking-[0.12em] hover:bg-[#141414] hover:text-white transition-colors"
                  >
                    Open Builder →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Agent Activity & Deployment Status */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-[#F6F4EF] border border-[#141414]/15">
            <div className="px-5 py-4 border-b border-[#141414]/12 flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#6F0D10]" />
                PROJECT ACTIVITY
              </h2>
              <Link
                href="/dashboard/agents"
                className="font-mono-label text-[10px] uppercase text-[#6F0D10]"
              >
                Agents →
              </Link>
            </div>
            {data.activities.length === 0 ? (
              <p className="p-5 text-xs text-[#5C5953]">
                No agent tasks recorded yet. Run a prompt in the AI Builder to stream real agent
                executions here.
              </p>
            ) : (
              <div className="divide-y divide-[#141414]/10 max-h-64 overflow-y-auto">
                {data.activities.map((a) => (
                  <div key={a.id} className="p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono-label text-[10px] uppercase">
                      <span className="font-semibold text-[#0D343E]">
                        {a.agent_name} · {a.project_name}
                      </span>
                      <span
                        className={
                          a.status === "completed"
                            ? "text-emerald-700"
                            : a.status === "failed"
                            ? "text-[#6F0D10]"
                            : "text-amber-700"
                        }
                      >
                        {a.status}
                      </span>
                    </div>
                    <p className="text-[#4A4843]">{a.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-[#F6F4EF] border border-[#141414]/15">
            <div className="px-5 py-4 border-b border-[#141414]/12 flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold uppercase">DEPLOYMENT STATUS</h2>
              <Link
                href="/dashboard/deployments"
                className="font-mono-label text-[10px] uppercase text-[#6F0D10]"
              >
                Manage →
              </Link>
            </div>
            {data.deployments.length === 0 ? (
              <p className="p-5 text-xs text-[#5C5953]">
                No deployments staged or published yet.
              </p>
            ) : (
              <div className="divide-y divide-[#141414]/10">
                {data.deployments.slice(0, 5).map((d) => (
                  <div key={d.id} className="p-3.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold">{d.project_name}</p>
                      <p className="font-mono text-[10px] text-[#5C5953] uppercase">
                        {d.provider} · {d.environment}
                      </p>
                    </div>
                    <span className="font-mono-label text-[10px] uppercase px-2 py-0.5 border border-[#141414]/20">
                      {d.status.replace("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
