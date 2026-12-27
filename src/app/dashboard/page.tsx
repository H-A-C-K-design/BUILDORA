"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  ArrowRight,
  Sparkles,
  Globe,
  ShieldCheck,
  Search,
  FolderKanban,
  Cpu,
  Rocket,
  AlertCircle,
  Paperclip,
  Image as ImageIcon,
  Loader2,
  ExternalLink,
  Code2,
} from "lucide-react";
import { GEMINI_DEFAULT_MODEL } from "@/lib/ai/models";
import {
  DEFAULT_IMAGE_PROMPT,
  extractImagesFromClipboard,
  isImageAttachment,
  MAX_IMAGES_PER_PROMPT,
  processImageFileForPrompt,
  type AttachmentPayload,
} from "@/lib/image-attachments";
import {
  formatImageQuotaExhaustedMessage,
  MAX_WINDOW_IMAGES,
} from "@/lib/image-quota";
import ImageAttachmentTray from "@/components/dashboard/ImageAttachmentTray";
import {
  CountUpMetric,
  Reveal,
  type RevealVariant,
} from "@/components/home/RevealPrimitives";
import BuildoraLogo from "@/components/BuildoraLogo";
import { useDashboardReveal } from "@/components/dashboard/DashboardRevealContext";

interface OverviewData {
  user: {
    fullName: string;
    email: string;
    creditsRemaining: number;
    imagesRemaining?: number;
    maxImages?: number;
    nextImageResetAt?: string | null;
  };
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

interface LocalhostSummary {
  projectId: string;
  running: boolean;
  port: number | null;
  url: string | null;
}

export default function DashboardOverviewPage() {
  const router = useRouter();
  const { revealReady, revealCycle } = useDashboardReveal();
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localhostMap, setLocalhostMap] = useState<Map<string, LocalhostSummary>>(new Map());

  const [quickPrompt, setQuickPrompt] = useState("");
  const [quickAttachments, setQuickAttachments] = useState<AttachmentPayload[]>([]);
  const [selectedFramework, setSelectedFramework] = useState("Next.js (TypeScript)");
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [railTab, setRailTab] = useState<"workspaces" | "activity">("workspaces");
  const [railSearch, setRailSearch] = useState("");

  useEffect(() => {
    fetch("/api/dashboard/overview", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load overview");
        setData(json);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Error loading dashboard"));

    fetch("/api/localhost", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.projects) return;
        const m = new Map<string, LocalhostSummary>();
        for (const row of d.projects as LocalhostSummary[]) {
          m.set(row.projectId, row);
        }
        setLocalhostMap(m);
      })
      .catch(() => {});
  }, []);

  const imagesRemaining = data?.user.imagesRemaining ?? MAX_WINDOW_IMAGES;
  const maxImages = data?.user.maxImages ?? MAX_WINDOW_IMAGES;
  const nextImageResetAt = data?.user.nextImageResetAt ?? null;

  const stageQuickImages = async (files: File[]) => {
    if (files.length === 0) return;
    setCreateError(null);
    const stagedImgCount = quickAttachments.filter(isImageAttachment).length;
    const allowedSlots = Math.min(imagesRemaining, MAX_IMAGES_PER_PROMPT) - stagedImgCount;
    if (allowedSlots <= 0) {
      setCreateError(
        formatImageQuotaExhaustedMessage({
          imagesRemaining,
          requestedCount: stagedImgCount + files.length,
          nextResetAt: nextImageResetAt,
        })
      );
      return;
    }
    const slice = files.slice(0, allowedSlots);
    const added: AttachmentPayload[] = [];
    for (let i = 0; i < slice.length; i += 1) {
      try {
        added.push(await processImageFileForPrompt(slice[i], stagedImgCount + i + 1));
      } catch (err) {
        setCreateError(err instanceof Error ? err.message : "Failed to process image.");
      }
    }
    if (added.length > 0) {
      setQuickAttachments((prev) => [...prev, ...added]);
    }
    if (files.length > slice.length) {
      setCreateError(
        formatImageQuotaExhaustedMessage({
          imagesRemaining,
          requestedCount: stagedImgCount + files.length,
          nextResetAt: nextImageResetAt,
        })
      );
    }
  };

  const handleQuickCreateAndBuild = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const hasImages = quickAttachments.some(isImageAttachment);
    const prompt = quickPrompt.trim() || (hasImages ? DEFAULT_IMAGE_PROMPT : "");
    if (!prompt || creating || creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true);
    setCreateError(null);
    try {
      const rawDerivedName = prompt
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .trim()
        .split(/\s+/)
        .slice(0, 4)
        .join(" ");
      const derivedName = rawDerivedName.length >= 2 ? rawDerivedName : "Buildora App";
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: derivedName.slice(0, 60),
          description: prompt.slice(0, 300),
          applicationType: "SaaS Platform",
          framework: selectedFramework,
          preferredModel: GEMINI_DEFAULT_MODEL,
          databasePreference: "Firebase Firestore",
          authRequired: true,
          creationSource: "prompt",
          initialPrompt: prompt,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        issues?: Array<{ path?: string; message?: string }>;
        project?: { id: string };
      };
      if (!res.ok || !json.project) {
        const firstIssue = json.issues?.[0];
        const detail = firstIssue?.message
          ? `${firstIssue.path ? `${firstIssue.path}: ` : ""}${firstIssue.message}`
          : "";
        setCreateError(
          detail ? `${json.error || "Validation failed"} (${detail})` : json.error || "Failed to initialize project."
        );
        return;
      }
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`buildora:autostart:${json.project.id}`, prompt);
        if (quickAttachments.length > 0) {
          try {
            sessionStorage.setItem(
              `buildora:autostart-attachments:${json.project.id}`,
              JSON.stringify(quickAttachments)
            );
          } catch {
            // If browser sessionStorage quota is tight, user can re-paste in studio
          }
        }
      }
      setQuickAttachments([]);
      router.push(`/dashboard/projects/${json.project.id}/builder`);
    } catch {
      setCreateError("Network error initializing project.");
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  if (error) {
    return (
      <div className="rounded-2xl p-6 border border-rose-200 bg-rose-50 text-sm text-rose-800">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-24 text-center text-xs font-medium text-[#6B7280] flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading Buildora Studio...
      </div>
    );
  }

  const aiReady = data.env.geminiConfigured;
  const firstName = data.user.fullName.split(" ")[0] || "Builder";

  const filteredProjects = data.projects.filter(
    (p) =>
      p.name.toLowerCase().includes(railSearch.toLowerCase()) ||
      p.framework.toLowerCase().includes(railSearch.toLowerCase())
  );

  return (
    <div key={revealCycle} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* MAIN STUDIO CANVAS (MATCHING REFERENCE CENTER GREETING + CARDS + PROMPT BAR) */}
      <div className="xl:col-span-8 space-y-5">
        {!aiReady && (
          <Reveal variant="drop-bounce" delayMs={60} durationMs={520} immediate={revealReady}>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Gemini API Key Needed</p>
                  <p className="opacity-85">
                    Configure your Google Gemini API key in Integrations to run website builds.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/integrations"
                className="shrink-0 rounded-full bg-[#111827] text-white px-4 py-2 text-[11px] font-medium"
              >
                Configure Integrations
              </Link>
            </div>
          </Reveal>
        )}

        {/* Hero Welcome Studio Box */}
        <Reveal variant="blur-focus" delayMs={40} durationMs={650} immediate={revealReady}>
          <section className="rounded-3xl bg-white border border-[#E5E7EB] p-5 sm:p-6 md:p-10 shadow-[0_2px_12px_rgba(0,0,0,0.025)] flex flex-col justify-between md:min-h-[540px] relative overflow-hidden">
            {/* Radiant Blue Halo Behind Brand Logo */}
            <div
              className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 w-64 h-40 rounded-full opacity-60 blur-2xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(14,165,233,0.6) 0%, rgba(37,99,235,0.42) 48%, rgba(255,255,255,0) 100%)",
              }}
            />

            <div className="relative z-10 text-center max-w-2xl mx-auto pt-4 space-y-6">
              <Reveal variant="scale-in" delayMs={100} durationMs={520} immediate={revealReady}>
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#EFECE6]/95 border border-sky-400/60 buildora-logo-glow-blue mx-auto">
                  <BuildoraLogo
                    size={46}
                    priority
                    className="drop-shadow-[0_0_8px_rgba(14,165,233,0.65)]"
                  />
                </div>
              </Reveal>

              <div>
                <Reveal variant="curtain-up" delayMs={160} durationMs={650} immediate={revealReady}>
                  <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-bold tracking-[0.04em] uppercase text-[#111827]">
                    WELCOME IN BUILDORA
                  </h1>
                </Reveal>
                <Reveal variant="line-expand" delayMs={260} durationMs={560} immediate={revealReady}>
                  <div className="h-[2px] w-24 mx-auto mt-3 rounded-full bg-gradient-to-r from-[#0D343E] via-[#6F0D10] to-amber-500 opacity-75" />
                </Reveal>
                <Reveal variant="fade-rise" delayMs={240} durationMs={540} immediate={revealReady}>
                  <p className="text-sm text-[#6B7280] mt-3">
                    Welcome back, {firstName}. How can I help you build and run your application today?
                  </p>
                </Reveal>
              </div>

              {/* 3 Reference Quick-Action Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-left pt-2">
                <Reveal variant="tilt-up" delayMs={300} durationMs={620} immediate={revealReady}>
                  <button
                    type="button"
                    onClick={() =>
                      setQuickPrompt(
                        "Build a modern SaaS analytics dashboard with user authentication, interactive charts, and real-time filters."
                      )
                    }
                    className="w-full h-full rounded-2xl bg-[#FAFAFB] hover:bg-white border border-[#E5E7EB] hover:border-[#D1D5DB] p-4 transition-all hover:shadow-md cursor-pointer space-y-2 text-left"
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-100/80 text-amber-700 flex items-center justify-center">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-semibold text-[#111827]">Generate web app</p>
                    <p className="text-[11px] text-[#6B7280] leading-relaxed">
                      Create full-stack UI, APIs &amp; database schemas from prompts
                    </p>
                  </button>
                </Reveal>

                <Reveal variant="scale-in" delayMs={380} durationMs={620} immediate={revealReady}>
                  <Link
                    href="/dashboard/localhost"
                    className="h-full rounded-2xl bg-[#FAFAFB] hover:bg-white border border-[#E5E7EB] hover:border-[#D1D5DB] p-4 transition-all hover:shadow-md space-y-2 block"
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center">
                      <Globe className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-semibold text-[#111827]">Run on localhost</p>
                    <p className="text-[11px] text-[#6B7280] leading-relaxed">
                      Write generated files to disk &amp; serve live on local ports
                    </p>
                  </Link>
                </Reveal>

                <Reveal variant="flip-card" delayMs={460} durationMs={620} immediate={revealReady}>
                  <Link
                    href="/dashboard/security"
                    className="h-full rounded-2xl bg-[#FAFAFB] hover:bg-white border border-[#E5E7EB] hover:border-[#D1D5DB] p-4 transition-all hover:shadow-md space-y-2 block"
                  >
                    <div className="w-8 h-8 rounded-xl bg-indigo-100/80 text-indigo-700 flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-semibold text-[#111827]">Security &amp; code scan</p>
                    <p className="text-[11px] text-[#6B7280] leading-relaxed">
                      Inspect vulnerabilities, secrets &amp; audit built codebases
                    </p>
                  </Link>
                </Reveal>
              </div>
            </div>

            {/* Bottom Rounded Prompt Composer (Matching Reference Bottom Input Bar) */}
            <Reveal variant="fade-rise" delayMs={480} durationMs={600} immediate={revealReady} className="relative z-10 mt-8">
              <form onSubmit={handleQuickCreateAndBuild}>
                {createError && (
                  <p className="text-xs text-rose-600 mb-2 px-1">{createError}</p>
                )}
                <div
                  className="rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] focus-within:bg-white focus-within:border-[#9CA3AF] p-3.5 shadow-xs transition-all space-y-3"
                  onDragOver={(e) => {
                    if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    const dropped = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
                      f.type.startsWith("image/")
                    );
                    if (dropped.length > 0) {
                      e.preventDefault();
                      void stageQuickImages(dropped);
                    }
                  }}
                >
                  <ImageAttachmentTray
                    attachments={quickAttachments}
                    onRemove={(idx) =>
                      setQuickAttachments((prev) => prev.filter((_, i) => i !== idx))
                    }
                    imagesRemaining={imagesRemaining}
                    maxImages={maxImages}
                    nextImageResetAt={nextImageResetAt}
                    compact
                  />

                  <textarea
                    rows={2}
                    value={quickPrompt}
                    onChange={(e) => setQuickPrompt(e.target.value)}
                    onPaste={(e) => {
                      const pastedImages = extractImagesFromClipboard(e.clipboardData);
                      if (pastedImages.length > 0) {
                        e.preventDefault();
                        void stageQuickImages(pastedImages);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleQuickCreateAndBuild();
                      }
                    }}
                    placeholder="Describe the website to build, or press Ctrl+V to paste a screenshot (up to 10 images per 16h window)..."
                    className="w-full bg-transparent text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none resize-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        className={`inline-flex items-center gap-1.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] px-3 py-1.5 text-[11px] font-medium text-[#374151] transition-colors ${
                          imagesRemaining <= 0 ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                        }`}
                        title="Upload or paste screenshots (max 10 images; resets 16h after reaching 0)"
                      >
                        <ImageIcon className="w-3 h-3" />
                        <span>Screenshot</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          multiple
                          disabled={imagesRemaining <= 0}
                          className="hidden"
                          onChange={(e) => {
                            const picked = Array.from(e.target.files ?? []);
                            if (picked.length > 0) void stageQuickImages(picked);
                            e.target.value = "";
                          }}
                        />
                      </label>

                      <Link
                        href="/dashboard/projects/new"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] px-3 py-1.5 text-[11px] font-medium text-[#374151] transition-colors"
                      >
                        <Paperclip className="w-3 h-3" />
                        <span>Import / Template</span>
                      </Link>

                      <select
                        value={selectedFramework}
                        onChange={(e) => setSelectedFramework(e.target.value)}
                        aria-label="Select Framework"
                        className="rounded-full bg-[#F3F4F6] px-3 py-1.5 text-[11px] font-medium text-[#374151] focus:outline-none cursor-pointer"
                      >
                        <option>Next.js (TypeScript)</option>
                        <option>React + TypeScript</option>
                        <option>HTML / CSS / JS</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={(!quickPrompt.trim() && quickAttachments.length === 0) || creating}
                      className="w-9 h-9 rounded-full bg-[#111827] hover:bg-[#1F2937] disabled:opacity-35 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      title="Create project, generate with AI & run on localhost"
                    >
                      {creating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowUp className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </Reveal>
          </section>
        </Reveal>

        {/* Compact Live KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {(
            [
              {
                label: "Projects",
                value: data.projects.length,
                sub: `${data.projects.reduce((a, p) => a + p.fileCount, 0)} files`,
                icon: FolderKanban,
                href: "/dashboard/projects",
                variant: "scale-in" as RevealVariant,
                delayMs: 360,
              },
              {
                label: "AI Tokens",
                value: data.usage.totalTokens,
                sub: `${data.usage.totalRequests} agent runs`,
                icon: Cpu,
                href: "/dashboard/agents",
                variant: "drop-bounce" as RevealVariant,
                delayMs: 430,
              },
              {
                label: "Deployments",
                value: data.deployments.length,
                sub: `${data.deployments.filter((d) => d.status === "live").length} live`,
                icon: Rocket,
                href: "/dashboard/deployments",
                variant: "tilt-up" as RevealVariant,
                delayMs: 500,
              },
              {
                label: "Security Alerts",
                value: data.securitySummary.totalOpen,
                sub: `${data.securitySummary.openCritical} crit · ${data.securitySummary.openHigh} high`,
                icon: ShieldCheck,
                href: "/dashboard/security",
                variant: "blur-focus" as RevealVariant,
                delayMs: 570,
              },
            ]
          ).map((stat) => {
            const Icon = stat.icon;
            return (
              <Reveal
                key={stat.label}
                variant={stat.variant}
                delayMs={stat.delayMs}
                durationMs={580}
                immediate={revealReady}
              >
                <Link
                  href={stat.href}
                  className="block h-full rounded-2xl bg-white border border-[#E5E7EB] p-4 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280]">
                    <span>{stat.label}</span>
                    <Icon className="w-4 h-4 text-[#111827]" />
                  </div>
                  <p className="text-2xl font-semibold text-[#111827] mt-1">
                    <CountUpMetric value={stat.value} suffix="" locale />
                  </p>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">{stat.sub}</p>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>

      {/* RIGHT PANEL — WORKSPACE & AGENT HISTORY (MATCHING REFERENCE RIGHT RAIL) */}
      <Reveal
        variant="curtain-right"
        delayMs={180}
        durationMs={700}
        immediate={revealReady}
        className="xl:col-span-4"
      >
      <aside className="rounded-3xl bg-white border border-[#E5E7EB] p-4 sm:p-5 shadow-[0_2px_12px_rgba(0,0,0,0.025)] flex flex-col justify-between md:min-h-[660px] space-y-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#111827]">Workspace history</h2>
            <div className="inline-flex rounded-full bg-[#F3F4F6] p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setRailTab("workspaces")}
                className={`px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                  railTab === "workspaces"
                    ? "bg-white text-[#111827] shadow-2xs"
                    : "text-[#6B7280]"
                }`}
              >
                Projects
              </button>
              <button
                type="button"
                onClick={() => setRailTab("activity")}
                className={`px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                  railTab === "activity"
                    ? "bg-white text-[#111827] shadow-2xs"
                    : "text-[#6B7280]"
                }`}
              >
                Agents
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3.5 top-2.5 text-[#9CA3AF]" />
            <input
              type="text"
              value={railSearch}
              onChange={(e) => setRailSearch(e.target.value)}
              placeholder="Search..."
              className="w-full rounded-full bg-[#F9FAFB] border border-[#E5E7EB] pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#9CA3AF]"
            />
          </div>

          {railTab === "workspaces" ? (
            <div className="space-y-2.5 max-h-[470px] overflow-y-auto pr-1">
              {filteredProjects.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E5E7EB] p-6 text-center space-y-2">
                  <Code2 className="w-6 h-6 text-[#9CA3AF] mx-auto" />
                  <p className="text-xs text-[#6B7280]">
                    No projects yet. Type a prompt on the left to build and run on localhost.
                  </p>
                </div>
              ) : (
                filteredProjects.slice(0, 8).map((p) => {
                  const lh = localhostMap.get(p.id);
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl bg-[#FAFAFB] hover:bg-white border border-[#E5E7EB] p-3.5 space-y-2 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/dashboard/projects/${p.id}/builder`}
                          className="text-xs font-semibold text-[#111827] hover:underline truncate"
                        >
                          {p.name}
                        </Link>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563] shrink-0">
                          {p.fileCount} files
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B7280] line-clamp-2">
                        {p.description || `${p.application_type} · ${p.framework}`}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        {lh?.running && lh.url ? (
                          <a
                            href={lh.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-medium text-emerald-700"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            localhost:{lh.port}
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ) : (
                          <span className="text-[10px] text-[#9CA3AF]">{p.framework}</span>
                        )}
                        <Link
                          href={`/dashboard/projects/${p.id}/builder`}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111827] hover:underline"
                        >
                          Open
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[470px] overflow-y-auto pr-1">
              {data.activities.length === 0 ? (
                <p className="text-xs text-[#6B7280] py-6 text-center">
                  No agent tasks executed yet.
                </p>
              ) : (
                data.activities.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#111827]">
                        {a.agent_name} · {a.project_name}
                      </span>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          a.status === "completed"
                            ? "bg-emerald-50 text-emerald-700"
                            : a.status === "failed"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7280]">{a.summary}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <Link
          href="/dashboard/projects/new"
          className="w-full rounded-full bg-[#111827] hover:bg-[#1F2937] text-white py-3 px-4 text-xs font-medium text-center transition-colors block"
        >
          Create new project
        </Link>
      </aside>
      </Reveal>
    </div>
  );
}
