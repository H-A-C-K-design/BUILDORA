"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { getFirebaseClientAuth, isFirebaseClientReady } from "@/lib/firebase/client";
import {
  LayoutDashboard,
  FolderKanban,
  PlusSquare,
  Sparkles,
  Code2,
  Database,
  Bot,
  ShieldCheck,
  Rocket,
  History,
  Plug,
  Settings,
  User,
  HelpCircle,
  LogOut,
  Search,
  Bell,
  ChevronLeft,
  ChevronRight,
  Coins,
  X,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth/session";
import { FourPointStar } from "@/components/home/RevealPrimitives";

export interface DashboardProjectOption {
  id: string;
  name: string;
  status: string;
  framework: string;
}

interface DashboardShellProps {
  user: SessionUser;
  projects: DashboardProjectOption[];
  openAlertsCount: number;
  children: React.ReactNode;
}

export default function DashboardShell({
  user,
  projects,
  openAlertsCount,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    projects[0]?.id ?? ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    projects: Array<{ id: string; name: string; framework: string }>;
    files: Array<{ id: string; project_id: string; project_name: string; path: string }>;
    findings: Array<{ id: string; project_id: string; title: string; severity: string }>;
  } | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Detect active project from URL if inside /dashboard/projects/[id]/...
  useEffect(() => {
    const match = pathname.match(/\/dashboard\/projects\/([0-9a-f-]{36})/i);
    if (match?.[1]) {
      setSelectedProjectId(match[1]);
    } else if (!selectedProjectId && projects[0]?.id) {
      setSelectedProjectId(projects[0].id);
    }
  }, [pathname, projects, selectedProjectId]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/dashboard/search?q=${encodeURIComponent(searchQuery.trim())}`
        );
        if (res.ok) {
          setSearchResults(await res.json());
        }
      } catch {
        // ignore transient search failure
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleLogout = async () => {
    if (isFirebaseClientReady()) {
      await signOut(getFirebaseClientAuth()).catch(() => {});
    }
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleProjectSwitch = (nextId: string) => {
    setSelectedProjectId(nextId);
    if (pathname.includes("/builder")) {
      router.push(`/dashboard/projects/${nextId}/builder`);
    }
  };

  const builderHref = selectedProjectId
    ? `/dashboard/projects/${selectedProjectId}/builder`
    : "/dashboard/builder";

  const navItems = [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { label: "Projects", href: "/dashboard/projects", icon: FolderKanban },
    { label: "Create Project", href: "/dashboard/projects/new", icon: PlusSquare },
    { label: "AI Builder", href: builderHref, icon: Sparkles },
    { label: "Code Editor", href: "/dashboard/editor", icon: Code2 },
    { label: "Database", href: "/dashboard/database", icon: Database },
    { label: "AI Agents", href: "/dashboard/agents", icon: Bot },
    { label: "Security Center", href: "/dashboard/security", icon: ShieldCheck },
    { label: "Deployments", href: "/dashboard/deployments", icon: Rocket },
    { label: "Version History", href: "/dashboard/versions", icon: History },
    { label: "Integrations", href: "/dashboard/integrations", icon: Plug },
    { label: "Settings", href: "/dashboard/settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] flex">
      {/* LEFT COLLAPSIBLE EDITORIAL SIDEBAR */}
      <aside
        className={`${
          collapsed ? "w-[68px]" : "w-[244px]"
        } shrink-0 bg-[#0D343E] text-[#EFECE6] border-r border-[#141414]/20 flex flex-col justify-between transition-all duration-300 sticky top-0 h-screen z-30`}
      >
        <div className="flex flex-col min-h-0">
          {/* Brand + Collapse Toggle */}
          <div className="h-16 px-4 border-b border-white/15 flex items-center justify-between">
            {!collapsed && (
              <Link
                href="/"
                className="font-wordmark text-xs tracking-[0.08em] flex items-center gap-2 hover:text-white"
                title="Back to Homepage"
              >
                <span>BUILDORA</span>
                <FourPointStar className="w-3.5 h-3.5" color="#EFECE6" />
              </Link>
            )}
            <button
              onClick={() => setCollapsed((v) => !v)}
              className="p-1.5 border border-white/20 hover:bg-white hover:text-[#141414] transition-colors cursor-pointer ml-auto"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Primary Nav */}
          <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5" aria-label="Dashboard navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname === item.href ||
                    (item.label === "AI Builder" && pathname.includes("/builder")) ||
                    (item.label === "Projects" &&
                      pathname === "/dashboard/projects");

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 text-xs font-mono-label tracking-[0.08em] uppercase transition-colors ${
                    isActive
                      ? "bg-[#6F0D10] text-white font-semibold"
                      : "text-[#EFECE6]/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom Controls */}
        <div className="border-t border-white/15 p-2 space-y-0.5 bg-[#09242B]">
          <Link
            href="/dashboard/account"
            className="flex items-center gap-3 px-3 py-2 text-[11px] font-mono-label uppercase tracking-[0.08em] text-[#EFECE6]/80 hover:bg-white/10 hover:text-white transition-colors"
            title={collapsed ? "User Profile" : undefined}
          >
            <User className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">User Profile</span>}
          </Link>
          <Link
            href="/dashboard/settings"
            className="flex items-center gap-3 px-3 py-2 text-[11px] font-mono-label uppercase tracking-[0.08em] text-[#EFECE6]/80 hover:bg-white/10 hover:text-white transition-colors"
            title={collapsed ? "Account Settings" : undefined}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">Account Settings</span>}
          </Link>
          <button
            onClick={() => setShowHelp(true)}
            className="w-full flex items-center gap-3 px-3 py-2 text-[11px] font-mono-label uppercase tracking-[0.08em] text-[#EFECE6]/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer text-left"
            title={collapsed ? "Help & Documentation" : undefined}
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">Help &amp; Docs</span>}
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 text-[11px] font-mono-label uppercase tracking-[0.08em] text-[#E5A9AA] hover:bg-[#6F0D10] hover:text-white transition-colors cursor-pointer text-left"
            title={collapsed ? "Logout" : undefined}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">Logout</span>}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOP NAVIGATION BAR */}
        <header className="h-16 bg-[#EFECE6]/95 backdrop-blur-sm border-b border-[#141414]/15 px-4 md:px-7 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="hidden md:inline-flex items-center gap-1.5 font-mono-label text-[10px] tracking-[0.16em] uppercase text-[#5C5953] hover:text-[#6F0D10]"
            >
              <span>HOMEPAGE</span>
              <ExternalLink className="w-3 h-3" />
            </Link>

            {/* Current Project Selector */}
            <div className="flex items-center gap-2 border border-[#141414]/20 bg-[#F6F4EF] px-2.5 py-1.5">
              <span className="font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#6F0D10] hidden sm:inline">
                PROJECT:
              </span>
              <select
                value={selectedProjectId}
                onChange={(e) => handleProjectSwitch(e.target.value)}
                aria-label="Current project selector"
                className="bg-transparent text-xs font-medium focus:outline-none max-w-[180px] truncate cursor-pointer"
              >
                {projects.length === 0 ? (
                  <option value="">No projects yet</option>
                ) : (
                  projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Global Search */}
          <div className="relative flex-1 max-w-md hidden sm:block">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#76726A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects, files, security findings..."
              className="w-full bg-[#F6F4EF] border border-[#141414]/20 pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#6F0D10]"
            />
            {searchResults && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-[#F6F4EF] border border-[#141414]/25 shadow-xl p-3 space-y-3 z-50 max-h-80 overflow-y-auto">
                <div className="flex items-center justify-between text-[10px] font-mono-label uppercase text-[#5C5953]">
                  <span>Global Search Results</span>
                  <button
                    onClick={() => setSearchQuery("")}
                    className="hover:text-[#6F0D10] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                {searchResults.projects.length === 0 &&
                searchResults.files.length === 0 &&
                searchResults.findings.length === 0 ? (
                  <p className="text-xs text-[#5C5953]">No matching records found.</p>
                ) : (
                  <>
                    {searchResults.projects.map((p) => (
                      <Link
                        key={p.id}
                        href={`/dashboard/projects/${p.id}/builder`}
                        onClick={() => setSearchQuery("")}
                        className="block p-2 hover:bg-[#EFECE6] text-xs border-b border-[#141414]/10"
                      >
                        <span className="font-mono-label text-[10px] text-[#6F0D10] mr-2">
                          PROJECT
                        </span>
                        <span className="font-semibold">{p.name}</span>
                      </Link>
                    ))}
                    {searchResults.files.map((f) => (
                      <Link
                        key={f.id}
                        href={`/dashboard/projects/${f.project_id}/builder`}
                        onClick={() => setSearchQuery("")}
                        className="block p-2 hover:bg-[#EFECE6] text-xs border-b border-[#141414]/10"
                      >
                        <span className="font-mono-label text-[10px] text-[#0D343E] mr-2">
                          FILE
                        </span>
                        <span>
                          {f.project_name} / {f.path}
                        </span>
                      </Link>
                    ))}
                    {searchResults.findings.map((s) => (
                      <Link
                        key={s.id}
                        href="/dashboard/security"
                        onClick={() => setSearchQuery("")}
                        className="block p-2 hover:bg-[#EFECE6] text-xs"
                      >
                        <span className="font-mono-label text-[10px] text-[#6F0D10] mr-2">
                          [{s.severity.toUpperCase()}]
                        </span>
                        <span>{s.title}</span>
                      </Link>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Utilities: Credits, Notifications, Profile Menu */}
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/account"
              className="hidden md:inline-flex items-center gap-1.5 border border-[#141414]/20 bg-[#F6F4EF] px-2.5 py-1.5 font-mono-label text-[10px] tracking-[0.12em] uppercase"
              title="Available AI studio credits"
            >
              <Coins className="w-3.5 h-3.5 text-[#6F0D10]" />
              <span>{user.creditsRemaining} CREDITS</span>
            </Link>

            <div className="relative">
              <button
                onClick={() => setShowNotifs((v) => !v)}
                className="relative p-2 border border-[#141414]/20 bg-[#F6F4EF] hover:bg-[#141414] hover:text-[#EFECE6] transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {openAlertsCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#6F0D10] text-white text-[9px] flex items-center justify-center font-bold">
                    {openAlertsCount}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-72 bg-[#F6F4EF] border border-[#141414]/25 shadow-xl p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#141414]/10 pb-2">
                    <span className="font-mono-label text-[10px] uppercase tracking-[0.16em]">
                      STUDIO ALERTS
                    </span>
                    <button
                      onClick={() => setShowNotifs(false)}
                      className="text-xs cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {openAlertsCount > 0 ? (
                    <Link
                      href="/dashboard/security"
                      onClick={() => setShowNotifs(false)}
                      className="flex items-start gap-2.5 p-2 bg-[#6F0D10]/10 border border-[#6F0D10]/30 text-xs"
                    >
                      <AlertTriangle className="w-4 h-4 text-[#6F0D10] shrink-0 mt-0.5" />
                      <span>
                        {openAlertsCount} open security finding(s) require review in Security Center.
                      </span>
                    </Link>
                  ) : (
                    <p className="text-xs text-[#5C5953]">
                      No unresolved security alerts or pending actions.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                onClick={() => setShowUserMenu((v) => !v)}
                className="flex items-center gap-2 border border-[#141414]/20 bg-[#141414] text-[#EFECE6] px-3 py-1.5 text-xs font-mono-label uppercase tracking-[0.08em] cursor-pointer hover:bg-[#6F0D10] transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="max-w-[110px] truncate">{user.fullName}</span>
              </button>
              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-[#F6F4EF] border border-[#141414]/25 shadow-xl p-2 z-50 text-xs">
                  <div className="px-3 py-2 border-b border-[#141414]/10">
                    <p className="font-semibold truncate">{user.fullName}</p>
                    <p className="text-[11px] text-[#5C5953] truncate">{user.email}</p>
                  </div>
                  <Link
                    href="/dashboard/account"
                    onClick={() => setShowUserMenu(false)}
                    className="block px-3 py-2 hover:bg-[#EFECE6]"
                  >
                    Account &amp; Profile
                  </Link>
                  <Link
                    href="/dashboard/integrations"
                    onClick={() => setShowUserMenu(false)}
                    className="block px-3 py-2 hover:bg-[#EFECE6]"
                  >
                    API Integrations
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 text-[#6F0D10] hover:bg-[#6F0D10]/10 cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* MAIN VIEWPORT */}
        <main className="flex-1 p-4 md:p-7 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* HELP & DOCUMENTATION MODAL */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#EFECE6] border border-[#141414]/25 max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#141414]/15 pb-3">
              <h3 className="font-display text-2xl font-bold uppercase">
                BUILDORA AI DOCUMENTATION
              </h3>
              <button
                onClick={() => setShowHelp(false)}
                className="p-1 hover:text-[#6F0D10] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-[#4A4843]">
              <p>
                <strong>1. Multi-Agent Pipeline:</strong> Sending a prompt in the AI Builder
                invokes Planner, Database, Backend, Frontend, Testing (esbuild), and Security agents
                sequentially using real Gemini 4 or OpenAI models.
              </p>
              <p>
                <strong>2. Live Preview Execution:</strong> Center panel compiles your stored
                Cloud Firestore project files with <code>esbuild</code> in real time and runs them inside a
                sandboxed iframe.
              </p>
              <p>
                <strong>3. Database &amp; Security Safety:</strong> Destructive SQL queries require
                explicit confirmation. Deployments stay in <code>pending_approval</code> until you
                approve them.
              </p>
              <p>
                <strong>4. Environment Setup:</strong> Configure Firebase Auth / Firestore keys and{" "}
                <code>GEMINI_API_KEY</code> in <code>.env.local</code> or manage provider keys under{" "}
                <Link
                  href="/dashboard/integrations"
                  onClick={() => setShowHelp(false)}
                  className="text-[#6F0D10] underline"
                >
                  Integrations
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
