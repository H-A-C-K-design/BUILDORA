import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { checkFirebaseHealth } from "@/lib/firebase/admin";
import { getDashboardLayoutSummary } from "@/lib/db/firestore-store";
import { getEnvHealth } from "@/lib/env";
import BuildoraLogo from "@/components/BuildoraLogo";
import DashboardShell from "@/components/dashboard/DashboardShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const fbHealth = await checkFirebaseHealth();
  const env = getEnvHealth();

  if (!fbHealth.connected || !env.firebaseClientConfigured) {
    if (fbHealth.quotaExceeded) {
      return (
        <div className="min-h-screen bg-[#EFECE6] text-[#141414] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-amber-700 bg-amber-50 p-8 space-y-4">
            <h1 className="font-display text-2xl font-bold uppercase text-amber-900">
              Firestore Daily Read Quota Reached
            </h1>
            <p className="text-sm text-amber-900/90 leading-relaxed">
              Your Firebase configuration is valid, but Cloud Firestore&apos;s free daily read
              limit has been exhausted for today. Access resumes automatically after the daily
              reset (~1:30 PM IST / midnight PT) or immediately when Blaze billing is enabled in
              Firebase Console.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/api/health"
                className="px-4 py-2 border border-amber-800/30 font-mono-label text-xs uppercase tracking-[0.14em] text-amber-900 hover:bg-amber-900 hover:text-white transition-colors"
              >
                Check Status
              </Link>
              <Link
                href="/"
                className="px-4 py-2 bg-[#111827] text-white font-mono-label text-xs uppercase tracking-[0.14em]"
              >
                Homepage
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-[#EFECE6] text-[#141414] flex items-center justify-center p-6">
        <div className="max-w-2xl w-full border border-[#141414]/20 bg-[#F6F4EF] p-8 md:p-10 space-y-6">
          <div className="flex items-center justify-between border-b border-[#141414]/15 pb-4">
            <span className="font-wordmark text-base tracking-[0.06em] inline-flex items-center gap-2.5">
              <BuildoraLogo size={28} priority />
              <span>BUILDORA</span>
            </span>
            <span className="font-mono-label text-[10px] tracking-[0.16em] uppercase px-2.5 py-1 bg-[#6F0D10] text-white">
              FIREBASE SETUP REQUIRED
            </span>
          </div>

          <div className="space-y-2">
            <p className="font-mono-label text-[11px] uppercase tracking-[0.16em] text-[#6F0D10]">
              / CLOUD FIRESTORE &amp; FIREBASE AUTH CHECK
            </p>
            <h1 className="font-display text-4xl font-bold uppercase">
              CONNECT YOUR FIREBASE PROJECT
            </h1>
            <p className="text-sm text-[#4A4843]">
              Buildora AI persists users, projects, files, versions, chat history, security scans,
              and deployments in <strong>Cloud Firestore</strong> with{" "}
              <strong>Firebase Auth</strong>. Add your Firebase project credentials to{" "}
              <code className="bg-white px-1.5 py-0.5 font-mono text-xs">.env.local</code>:
            </p>
          </div>

          <div className="bg-[#0D343E] text-[#EFECE6] p-5 font-mono text-xs space-y-1.5 overflow-x-auto">
            <p className="text-white/60"># Create d:\build ai\.env.local with:</p>
            <p>NEXT_PUBLIC_FIREBASE_API_KEY=&quot;...&quot;</p>
            <p>NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=&quot;your-project.firebaseapp.com&quot;</p>
            <p>NEXT_PUBLIC_FIREBASE_PROJECT_ID=&quot;your-project-id&quot;</p>
            <p>NEXT_PUBLIC_FIREBASE_APP_ID=&quot;...&quot;</p>
            <p className="pt-2 text-white/60"># Firebase Admin SDK (service account):</p>
            <p>FIREBASE_SERVICE_ACCOUNT_JSON=&apos;&#123;&quot;project_id&quot;:...&#125;&apos;</p>
            <p className="pt-2 text-white/60"># AI Model Key:</p>
            <p>GEMINI_API_KEY=&quot;your-gemini-api-key&quot;</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono-label uppercase">
            <div className="p-3 border border-[#141414]/15 bg-white">
              FIREBASE WEB SDK:{" "}
              {env.firebaseClientConfigured ? "CONFIGURED" : "MISSING"}
            </div>
            <div className="p-3 border border-[#141414]/15 bg-white">
              FIRESTORE ADMIN:{" "}
              {fbHealth.connected
                ? "CONNECTED"
                : fbHealth.configured
                ? "CONNECTION ERROR"
                : "MISSING"}
              {fbHealth.error && (
                <p className="text-[10px] text-[#6F0D10] mt-1 normal-case">
                  Check server logs and Firebase credentials.
                </p>
              )}
            </div>
            <div className="p-3 border border-[#141414]/15 bg-white">
              GEMINI_API_KEY: {env.geminiConfigured ? "CONFIGURED" : "MISSING"}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/api/health"
              className="px-4 py-2.5 border border-[#141414]/25 font-mono-label text-xs uppercase tracking-[0.14em] hover:bg-[#141414] hover:text-white transition-colors"
            >
              Inspect /api/health
            </Link>
            <Link
              href="/"
              className="px-4 py-2.5 bg-[#6F0D10] text-white font-mono-label text-xs uppercase tracking-[0.14em]"
            >
              Return to Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  let projectsSummary: Array<{
    id: string;
    name: string;
    status: string;
    framework: string;
    fileCount: number;
  }>;
  let openAlertsCount = 0;

  try {
    const summary = await getDashboardLayoutSummary(user.id);
    projectsSummary = summary.projects;
    openAlertsCount = summary.openAlertsCount;
  } catch {
    return (
      <div className="min-h-screen bg-[#EFECE6] text-[#141414] flex items-center justify-center p-6">
        <div className="max-w-lg w-full border border-amber-700 bg-amber-50 p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold uppercase text-amber-900">
            Firestore Daily Read Quota Reached
          </h1>
          <p className="text-sm text-amber-900/90 leading-relaxed">
            Your Firebase configuration is valid, but Cloud Firestore&apos;s free daily read
            limit has been exhausted for today. Access resumes automatically after the daily
            reset (~1:30 PM IST / midnight PT) or immediately when Blaze billing is enabled in
            Firebase Console.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/api/health"
              className="px-4 py-2 border border-amber-800/30 font-mono-label text-xs uppercase tracking-[0.14em] text-amber-900 hover:bg-amber-900 hover:text-white transition-colors"
            >
              Check Status
            </Link>
            <Link
              href="/"
              className="px-4 py-2 bg-[#111827] text-white font-mono-label text-xs uppercase tracking-[0.14em]"
            >
              Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardShell
      user={user}
      projects={projectsSummary}
      openAlertsCount={openAlertsCount}
    >
      {children}
    </DashboardShell>
  );
}
