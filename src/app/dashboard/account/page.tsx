"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  User,
  CheckCircle2,
  AlertCircle,
  FolderKanban,
  Cpu,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import {
  CREDIT_RESET_HOURS,
  formatResetCountdown,
  MAX_WINDOW_CREDITS,
} from "@/lib/credits";
import { CountUpMetric } from "@/components/home/RevealPrimitives";

interface ProfileStats {
  projectCount: number;
  fileCount: number;
  totalTokens: number;
  totalRequests: number;
  deploymentCount: number;
  liveDeployments: number;
  securityOpen: number;
  securityCritical: number;
  securityHigh: number;
}

export default function AccountPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [bio, setBio] = useState("");
  const [creditsRemaining, setCreditsRemaining] = useState(MAX_WINDOW_CREDITS);
  const [maxCredits, setMaxCredits] = useState(MAX_WINDOW_CREDITS);
  const [planName, setPlanName] = useState("Free");
  const [nextCreditResetAt, setNextCreditResetAt] = useState<string | null>(null);
  const [creditsUsed, setCreditsUsed] = useState(0);
  const [usageHistory, setUsageHistory] = useState<
    Array<{
      id: string;
      action_type: string;
      model: string;
      total_tokens: number;
      credits_delta: number;
      created_at: string;
    }>
  >([]);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/account", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setFullName(d.user.fullName || "");
          setEmail(d.user.email || "");
          setCompany(d.user.company || "");
          setBio(d.user.bio || "");
          setCreditsRemaining(d.user.creditsRemaining ?? MAX_WINDOW_CREDITS);
          setMaxCredits(d.user.maxCredits ?? MAX_WINDOW_CREDITS);
          setPlanName(d.user.planName || "Free");
          setNextCreditResetAt(d.user.nextCreditResetAt ?? null);
          setCreditsUsed(d.user.creditsUsed ?? 0);
        }
        setUsageHistory(d.usageHistory ?? []);
      });

    fetch("/api/dashboard/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((ov) => {
        if (!ov) return;
        const projects = Array.isArray(ov.projects) ? ov.projects : [];
        const deployments = Array.isArray(ov.deployments) ? ov.deployments : [];
        setStats({
          projectCount: projects.length,
          fileCount: projects.reduce(
            (sum: number, p: { fileCount?: number }) => sum + (p.fileCount ?? 0),
            0
          ),
          totalTokens: ov.usage?.totalTokens ?? 0,
          totalRequests: ov.usage?.totalRequests ?? 0,
          deploymentCount: deployments.length,
          liveDeployments: deployments.filter(
            (d: { status?: string }) => d.status === "live"
          ).length,
          securityOpen: ov.securitySummary?.totalOpen ?? 0,
          securityCritical: ov.securitySummary?.openCritical ?? 0,
          securityHigh: ov.securitySummary?.openHigh ?? 0,
        });
      })
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        company,
        bio,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Update failed");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setMsg("Account profile updated in Cloud Firestore.");
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div className="border-b border-[#141414]/15 pb-5">
        <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
          / USER PROFILE &amp; USAGE LEDGER
        </p>
        <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
          ACCOUNT &amp; PROFILE
        </h1>
      </div>

      {/* Live Workspace KPI Row moved from Dashboard */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              label: "Projects",
              value: stats.projectCount,
              sub: `${stats.fileCount} files`,
              icon: FolderKanban,
              href: "/dashboard/projects",
            },
            {
              label: "AI Tokens",
              value: stats.totalTokens,
              sub: `${stats.totalRequests} agent runs`,
              icon: Cpu,
              href: "/dashboard/agents",
            },
            {
              label: "Deployments",
              value: stats.deploymentCount,
              sub: `${stats.liveDeployments} live`,
              icon: Rocket,
              href: "/dashboard/deployments",
            },
            {
              label: "Security Alerts",
              value: stats.securityOpen,
              sub: `${stats.securityCritical} crit · ${stats.securityHigh} high`,
              icon: ShieldCheck,
              href: "/dashboard/security",
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <Link
                key={stat.label}
                href={stat.href}
                className="block rounded-2xl bg-white border border-[#E5E7EB] p-4 hover:shadow-sm transition-all"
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
            );
          })}
        </div>
      )}

      {msg && (
        <div className="p-3 border border-emerald-700 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{msg}</span>
        </div>
      )}
      {error && (
        <div className="p-3 border border-[#6F0D10] bg-[#6F0D10]/10 text-xs text-[#6F0D10] flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-6 bg-[#F6F4EF] border border-[#141414]/15 p-6 space-y-4"
        >
          <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
            <User className="w-4 h-4 text-[#6F0D10]" />
            PROFILE &amp; SECURITY
          </h2>

          <div className="space-y-1">
            <label className="block font-mono-label text-[10px] uppercase">Email</label>
            <input
              type="email"
              disabled
              value={email}
              className="w-full bg-[#EFECE6] border border-[#141414]/15 px-3 py-2 text-xs text-[#5C5953]"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-mono-label text-[10px] uppercase">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-mono-label text-[10px] uppercase">Company</label>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-mono-label text-[10px] uppercase">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
            />
          </div>

          <div className="pt-3 border-t border-[#141414]/10 space-y-2">
            <p className="font-mono-label text-[10px] uppercase text-[#6F0D10]">
              Set New Password (Firebase Auth, Optional)
            </p>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password (required to change)"
              className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
            />
            <input
              type="password"
              minLength={8}
              maxLength={128}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ chars)"
              className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            className="bg-[#6F0D10] text-white px-6 py-2.5 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer"
          >
            Save Profile Changes
          </button>
        </form>

        <div className="lg:col-span-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#0D343E] text-white p-5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono-label text-[10px] uppercase opacity-75">
                  Credits Remaining
                </p>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase">
                  {planName} Plan
                </span>
              </div>
              <p className="font-display text-4xl font-bold mt-1">
                {creditsRemaining} / {maxCredits}
              </p>
              <p className="text-[11px] opacity-80">
                {nextCreditResetAt
                  ? `Resets to ${maxCredits} in ${formatResetCountdown(nextCreditResetAt) ?? "soon"}`
                  : `${maxCredits} credits per ${CREDIT_RESET_HOURS}-hour window`}
              </p>
              <Link
                href="/dashboard/plans"
                className="inline-block pt-1 text-[11px] font-semibold underline text-amber-300 hover:text-amber-200"
              >
                {creditsRemaining <= 0
                  ? `${Math.max(0, maxCredits - creditsRemaining)}/${maxCredits} used · Upgrade plan →`
                  : "View Plans & Upgrade →"}
              </Link>
            </div>
            <div className="bg-[#F6F4EF] border border-[#141414]/15 p-5">
              <p className="font-mono-label text-[10px] uppercase text-[#5C5953]">Credits Used</p>
              <p className="font-display text-4xl font-bold mt-1">{creditsUsed}</p>
            </div>
          </div>

          <div className="bg-[#F6F4EF] border border-[#141414]/15">
            <div className="px-5 py-3.5 border-b border-[#141414]/12">
              <h2 className="font-display text-2xl font-bold uppercase">
                REAL-TIME AI USAGE RECORDS
              </h2>
            </div>
            {usageHistory.length === 0 ? (
              <p className="p-5 text-xs text-[#5C5953]">No AI usage recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#141414]/10 max-h-80 overflow-y-auto text-xs font-mono">
                {usageHistory.map((u) => (
                  <div key={u.id} className="p-3.5 flex items-center justify-between">
                    <div>
                      <span className="font-bold uppercase">{u.action_type}</span>
                      <span className="text-[#5C5953] ml-2">{u.model}</span>
                    </div>
                    <span>
                      {u.total_tokens} tok (-{u.credits_delta} cr)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
