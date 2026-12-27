"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import {
  Home,
  FolderKanban,
  FolderOpen,
  Library,
  PlusSquare,
  Sparkles,
  Database,
  Bot,
  ShieldCheck,
  Rocket,
  History,
  Plug,
  Key,
  Settings,
  LogOut,
  HelpCircle,
  Search,
  Bell,
  ChevronDown,
  ChevronUp,
  Coins,
  ExternalLink,
  Menu,
  X,
  AlertTriangle,
  Globe,
  User,
  PanelTopClose,
  PanelTopOpen,
} from "lucide-react";
import { getFirebaseClientAuth, isFirebaseClientReady } from "@/lib/firebase/client";
import type { SessionUser } from "@/lib/auth/session";
import { formatResetCountdown, MAX_WINDOW_CREDITS } from "@/lib/credits";
import BuildoraLogo from "@/components/BuildoraLogo";
import WelcomeIntroOverlay from "@/components/dashboard/WelcomeIntroOverlay";
import { DashboardRevealProvider } from "@/components/dashboard/DashboardRevealContext";

interface DashboardShellProps {
  user: SessionUser;
  projects: Array<{
    id: string;
    name: string;
    status: string;
    framework: string;
    fileCount?: number;
  }>;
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
  const [collapsed, setCollapsed] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [libraryExpanded, setLibraryExpanded] = useState(true);
  const [toolsExpanded, setToolsExpanded] = useState(true);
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
  const [runningLocalhostCount, setRunningLocalhostCount] = useState(0);
  const [manualTopBarHidden, setManualTopBarHidden] = useState<boolean | null>(null);
  const [studioFullscreen, setStudioFullscreen] = useState(false);
  const [introActive, setIntroActive] = useState(false);
  const [revealCycle, setRevealCycle] = useState(0);

  const handleIntroStateChange = useCallback((active: boolean) => {
    setIntroActive(active);
  }, []);

  const handleRevealStart = useCallback(() => {
    setRevealCycle((c) => c + 1);
  }, []);
  const [liveQuota, setLiveQuota] = useState<{
    userId: string;
    creditsRemaining: number;
    nextCreditResetAt: string | null;
  } | null>(null);

  const creditsRemaining =
    liveQuota?.userId === user.id ? liveQuota.creditsRemaining : user.creditsRemaining;
  const nextCreditResetAt =
    liveQuota?.userId === user.id ? liveQuota.nextCreditResetAt : user.nextCreditResetAt;
  const maxCredits = user.maxCredits || MAX_WINDOW_CREDITS;
  const resetCountdown = formatResetCountdown(nextCreditResetAt);
  const creditsTitle = resetCountdown
    ? `${creditsRemaining}/${maxCredits} credits · resets to ${maxCredits} in ${resetCountdown}`
    : `${creditsRemaining}/${maxCredits} credits · resets every 8 hours`;

  const isBuilderRoute =
    pathname.includes("/builder") || pathname === "/dashboard/editor";
  const hideTopBar =
    studioFullscreen ||
    (manualTopBarHidden !== null ? manualTopBarHidden : isBuilderRoute);

  const routeMatch = pathname.match(/\/dashboard\/projects\/([^/]+)/i);
  const routeProjectId =
    routeMatch?.[1] && routeMatch[1] !== "new" ? routeMatch[1] : "";
  const activeProjectId = routeProjectId || selectedProjectId || projects[0]?.id || "";

  useEffect(() => {
    if (!searchQuery.trim()) return;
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

  useEffect(() => {
    let active = true;
    fetch("/api/localhost", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.projects) return;
        const count = (d.projects as Array<{ running?: boolean }>).filter((p) => p.running).length;
        setRunningLocalhostCount(count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const onFullscreen = (e: Event) => {
      const active = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
      setStudioFullscreen(active);
    };
    const onToggleTopbar = () => {
      setManualTopBarHidden((prev) => !(prev !== null ? prev : isBuilderRoute));
    };
    window.addEventListener("buildora:studio-fullscreen", onFullscreen);
    window.addEventListener("buildora:toggle-topbar", onToggleTopbar);
    const onCreditsUpdated = () => {
      fetch("/api/account", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.user && typeof d.user.creditsRemaining === "number") {
            setLiveQuota({
              userId: d.user.id || user.id,
              creditsRemaining: d.user.creditsRemaining,
              nextCreditResetAt: d.user.nextCreditResetAt ?? null,
            });
          }
        })
        .catch(() => {});
    };
    window.addEventListener("buildora:credits-updated", onCreditsUpdated);
    return () => {
      window.removeEventListener("buildora:studio-fullscreen", onFullscreen);
      window.removeEventListener("buildora:toggle-topbar", onToggleTopbar);
      window.removeEventListener("buildora:credits-updated", onCreditsUpdated);
    };
  }, [isBuilderRoute, user.id]);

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

  const builderHref = activeProjectId
    ? `/dashboard/projects/${activeProjectId}/builder`
    : "/dashboard/builder";

  const primaryNav = [
    { label: "Home", href: "/dashboard", icon: Home },
    { label: "AI Studio", href: builderHref, icon: Sparkles },
    { label: "Projects", href: "/dashboard/projects", icon: FolderKanban },
    { label: "Create Project", href: "/dashboard/projects/new", icon: PlusSquare },
    {
      label: "Security",
      href: "/dashboard/security",
      icon: ShieldCheck,
      badge: openAlertsCount > 0 ? openAlertsCount : undefined,
    },
  ];

  const toolsNav = [
    { label: "Database", href: "/dashboard/database", icon: Database },
    { label: "AI Agents", href: "/dashboard/agents", icon: Bot },
    { label: "Deployments", href: "/dashboard/deployments", icon: Rocket },
    { label: "Versions", href: "/dashboard/versions", icon: History },
    { label: "Integrations", href: "/dashboard/integrations", icon: Plug },
    { label: "API & Plugin", href: "/dashboard/api-gateway", icon: Key },
    { label: "Settings", href: "/dashboard/settings", icon: Settings },
  ];

  const totalFilesCount = projects.reduce((sum, p) => sum + (p.fileCount ?? 0), 0);

  const initials = user.fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="min-h-[100dvh] bg-[#F3F4F6] text-[#111827] flex overflow-x-clip">
      <WelcomeIntroOverlay
        onIntroStateChange={handleIntroStateChange}
        onRevealStart={handleRevealStart}
      />
      {/* Mobile Sidebar Backdrop (< lg) */}
      {!studioFullscreen && mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* LEFT COLLAPSIBLE SIDEBAR (Slide-over drawer on Android/iOS, sticky on lg+) */}
      {!studioFullscreen && (
      <aside
        className={`${
          collapsed ? "lg:w-[74px]" : "lg:w-[248px]"
        } w-[264px] max-w-[84vw] shrink-0 bg-[#F7F8FA] border-r border-[#E5E7EB] flex flex-col justify-between transition-all duration-300 fixed inset-y-0 left-0 z-50 h-[100dvh] lg:sticky lg:top-0 lg:z-30 ${
          mobileMenuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full lg:translate-x-0"
        } ${introActive ? "lg:opacity-0" : "lg:dashboard-reveal-sidebar"}`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand (compact logo rail by default on desktop; click logo to toggle sidebar) */}
          <div
            className={`h-16 flex items-center ${
              collapsed && !mobileMenuOpen ? "lg:justify-center px-2" : "justify-between px-4"
            }`}
          >
            {mobileMenuOpen ? (
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="font-wordmark text-sm tracking-[0.06em] flex items-center gap-2 text-[#111827] hover:opacity-80"
                title="Back to Homepage"
              >
                <BuildoraLogo size={30} priority />
                <span>BUILDORA</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className={`hidden lg:inline-flex items-center rounded-xl p-1.5 hover:bg-white/80 transition-colors cursor-pointer ${
                  collapsed ? "justify-center" : "gap-2 font-wordmark text-sm tracking-[0.06em] text-[#111827]"
                }`}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                <BuildoraLogo size={30} priority />
                {!collapsed && <span>BUILDORA</span>}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer ml-auto"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nav Scroll Area */}
          <nav
            className="flex-1 overflow-y-auto px-3 py-2 space-y-1"
            aria-label="Dashboard navigation"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) {
                setMobileMenuOpen(false);
              }
            }}
          >
            {primaryNav.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname === item.href ||
                    (item.label === "AI Studio" && pathname.includes("/builder")) ||
                    (item.label === "Projects" && pathname === "/dashboard/projects");

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] transition-all ${
                    isActive
                      ? "bg-white text-[#111827] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.06)] border border-[#E5E7EB]/80"
                      : "text-[#4B5563] hover:bg-white/70 hover:text-[#111827] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-[#111827]" : "text-[#6B7280]"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full text-[10px] font-semibold bg-[#111827] text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Library Collapsible Section for Project Files */}
            <div className="pt-4">
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => setLibraryExpanded((v) => !v)}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <span>Library</span>
                  {libraryExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {(libraryExpanded || collapsed) && (
                <div className="mt-1 space-y-0.5">
                  <Link
                    href="/dashboard/library"
                    title={collapsed ? `Library (${totalFilesCount})` : undefined}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-all ${
                      pathname === "/dashboard/library"
                        ? "bg-white text-[#111827] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.06)] border border-[#E5E7EB]/80"
                        : "text-[#4B5563] hover:bg-white/70 hover:text-[#111827] font-medium"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Library
                        className={`w-4 h-4 shrink-0 ${
                          pathname === "/dashboard/library" ? "text-[#111827]" : "text-[#6B7280]"
                        }`}
                      />
                      {!collapsed && <span className="truncate">All Files</span>}
                    </span>
                    {!collapsed && (
                      <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full text-[10px] font-semibold bg-[#111827] text-white">
                        {totalFilesCount}
                      </span>
                    )}
                  </Link>

                  {!collapsed &&
                    projects.slice(0, 4).map((p) => (
                      <Link
                        key={p.id}
                        href={`/dashboard/library?project=${p.id}`}
                        className="flex items-center justify-between gap-2 pl-6 pr-3 py-1.5 rounded-xl text-[12px] text-[#4B5563] hover:bg-white/70 hover:text-[#111827] font-medium transition-all"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#6B7280]" />
                          <span className="truncate">{p.name}</span>
                        </span>
                        <span className="text-[10px] font-mono text-[#6B7280] shrink-0">
                          {p.fileCount ?? 0}
                        </span>
                      </Link>
                    ))}
                </div>
              )}
            </div>

            {/* AI Tools Collapsible Group */}
            <div className="pt-4">
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => setToolsExpanded((v) => !v)}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <span>AI tools</span>
                  {toolsExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {(toolsExpanded || collapsed) && (
                <div className="mt-1 space-y-0.5">
                  {toolsNav.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-all ${
                          isActive
                            ? "bg-white text-[#111827] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.06)] border border-[#E5E7EB]/80"
                            : "text-[#4B5563] hover:bg-white/70 hover:text-[#111827] font-medium"
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? "text-[#111827]" : "text-[#6B7280]"
                          }`}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Bottom Frosted Profile Card */}
        <div className="p-3">
          {!collapsed ? (
            <div className="rounded-2xl bg-gradient-to-br from-[#E8EAEE] to-[#DFE3EA] border border-black/5 p-3 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#111827] text-white flex items-center justify-center text-xs font-semibold shrink-0 relative">
                  {initials || <User className="w-4 h-4" />}
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#E8EAEE] absolute -bottom-0.5 -right-0.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111827] truncate">
                    {user.fullName}
                  </p>
                  <p className="text-[11px] text-[#6B7280] truncate">{user.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Link
                  href="/dashboard/account"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-white hover:bg-[#111827] hover:text-white text-[#111827] py-1.5 px-2.5 text-[11px] font-medium shadow-2xs transition-colors"
                  title={creditsTitle}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>
                    {creditsRemaining} / {maxCredits} Credits
                  </span>
                </Link>
                <button
                  onClick={() => setShowHelp(true)}
                  className="p-1.5 rounded-full bg-white/80 hover:bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  title="Help & Documentation"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleLogout}
                  className="p-1.5 rounded-full bg-white/80 hover:bg-rose-600 text-[#4B5563] hover:text-white cursor-pointer transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Link
                href="/dashboard/account"
                title="Account & Profile"
                className="w-9 h-9 rounded-full bg-[#111827] text-white flex items-center justify-center text-xs font-semibold"
              >
                {initials || "B"}
              </Link>
              <button
                onClick={handleLogout}
                title="Logout"
                className="p-2 rounded-xl text-[#6B7280] hover:bg-white hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
      )}

      {/* MAIN STUDIO CANVAS */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#FAFAFC]">
        {/* TOP NAVIGATION BAR */}
        {!hideTopBar && (
        <header
          className={`h-14 sm:h-16 bg-white/95 backdrop-blur-md border-b border-[#E5E7EB] px-3 sm:px-4 md:px-7 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20 ${
            introActive ? "opacity-0" : "dashboard-reveal-topbar"
          }`}
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#E5E7EB] bg-white text-[#111827] shrink-0 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <Link
              href="/"
              className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-[11px] font-medium text-[#4B5563] hover:text-[#111827] hover:bg-white transition-colors"
            >
              <span>Homepage</span>
              <ExternalLink className="w-3 h-3" />
            </Link>

            {/* Current Project Selector */}
            <div className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 sm:px-3 py-1.5 min-w-0">
              <span className="text-[11px] font-medium text-[#6B7280] hidden sm:inline">
                Project
              </span>
              <select
                value={activeProjectId}
                onChange={(e) => handleProjectSwitch(e.target.value)}
                aria-label="Current project selector"
                className="bg-transparent text-xs font-semibold text-[#111827] focus:outline-none max-w-[130px] sm:max-w-[180px] truncate cursor-pointer"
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
            <Search className="w-3.5 h-3.5 absolute left-3.5 top-2.5 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                const next = e.target.value;
                setSearchQuery(next);
                if (!next.trim()) setSearchResults(null);
              }}
              placeholder="Search projects, files, security findings..."
              className="w-full bg-[#F3F4F6]/80 border border-transparent focus:bg-white focus:border-[#D1D5DB] rounded-full pl-9 pr-4 py-1.5 text-xs focus:outline-none transition-all"
            />
            {searchResults && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl p-3 space-y-2 z-50 max-h-80 overflow-y-auto">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280] px-1">
                  <span>Search results</span>
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setSearchResults(null);
                    }}
                    className="hover:text-[#111827] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                {searchResults.projects.length === 0 &&
                searchResults.files.length === 0 &&
                searchResults.findings.length === 0 ? (
                  <p className="text-xs text-[#6B7280] px-1">No matching records found.</p>
                ) : (
                  <>
                    {searchResults.projects.map((p) => (
                      <Link
                        key={p.id}
                        href={`/dashboard/projects/${p.id}/builder`}
                        onClick={() => setSearchQuery("")}
                        className="block p-2 rounded-xl hover:bg-[#F3F4F6] text-xs"
                      >
                        <span className="text-[10px] font-semibold text-indigo-600 mr-2">
                          PROJECT
                        </span>
                        <span className="font-medium text-[#111827]">{p.name}</span>
                      </Link>
                    ))}
                    {searchResults.files.map((f) => (
                      <Link
                        key={f.id}
                        href={`/dashboard/projects/${f.project_id}/builder`}
                        onClick={() => setSearchQuery("")}
                        className="block p-2 rounded-xl hover:bg-[#F3F4F6] text-xs"
                      >
                        <span className="text-[10px] font-semibold text-emerald-700 mr-2">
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
                        className="block p-2 rounded-xl hover:bg-[#F3F4F6] text-xs"
                      >
                        <span className="text-[10px] font-semibold text-rose-700 mr-2">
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

          {/* Right Utilities */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard/localhost"
              className={`hidden lg:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium border transition-colors ${
                runningLocalhostCount > 0
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-[#F9FAFB] border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>
                {runningLocalhostCount > 0
                  ? `${runningLocalhostCount} Localhost Live`
                  : "Localhost"}
              </span>
            </Link>

            <Link
              href="/dashboard/account"
              className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-[11px] font-medium text-[#111827]"
              title={creditsTitle}
            >
              <Coins className="w-3.5 h-3.5 text-amber-600" />
              <span>
                {creditsRemaining} / {maxCredits} Credits
              </span>
            </Link>

            <div className="relative">
              <button
                onClick={() => setShowNotifs((v) => !v)}
                className="relative p-2 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {openAlertsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#111827] text-white text-[9px] flex items-center justify-center font-bold">
                    {openAlertsCount}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-2">
                    <span className="text-xs font-semibold text-[#111827]">
                      Studio Alerts
                    </span>
                    <button
                      onClick={() => setShowNotifs(false)}
                      className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {openAlertsCount > 0 ? (
                    <Link
                      href="/dashboard/security"
                      onClick={() => setShowNotifs(false)}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900"
                    >
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        {openAlertsCount} open security finding(s) require review in Security Center.
                      </span>
                    </Link>
                  ) : (
                    <p className="text-xs text-[#6B7280]">
                      No unresolved security alerts or pending actions.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                onClick={() => setShowUserMenu((v) => !v)}
                className="flex items-center gap-2 rounded-full bg-[#111827] text-white px-3.5 py-1.5 text-xs font-medium cursor-pointer hover:bg-[#1F2937] transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="max-w-[110px] truncate">{user.fullName}</span>
              </button>
              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl p-2 z-50 text-xs">
                  <div className="px-3 py-2 border-b border-[#F3F4F6]">
                    <p className="font-semibold text-[#111827] truncate">{user.fullName}</p>
                    <p className="text-[11px] text-[#6B7280] truncate">{user.email}</p>
                  </div>
                  <Link
                    href="/dashboard/account"
                    onClick={() => setShowUserMenu(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-[#F3F4F6]"
                  >
                    Account &amp; Profile
                  </Link>
                  <Link
                    href="/dashboard/integrations"
                    onClick={() => setShowUserMenu(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-[#F3F4F6]"
                  >
                    API Integrations
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setManualTopBarHidden(true)}
              className="p-2 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] transition-colors cursor-pointer"
              title="Hide top bar for extra space"
              aria-label="Hide top navigation bar"
            >
              <PanelTopClose className="w-4 h-4" />
            </button>
          </div>
        </header>
        )}

        {hideTopBar && !studioFullscreen && !isBuilderRoute && (
          <button
            type="button"
            onClick={() => setManualTopBarHidden(false)}
            className="fixed top-2.5 right-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white/95 backdrop-blur-sm px-3 py-1 text-[11px] font-medium text-[#374151] shadow-sm hover:text-[#111827] cursor-pointer"
            title="Show top navigation bar"
          >
            <PanelTopOpen className="w-3.5 h-3.5" />
            <span>Show Header</span>
          </button>
        )}

        {/* MAIN VIEWPORT */}
        <main
          className={`${
            studioFullscreen
              ? "flex-1 p-0 w-full"
              : isBuilderRoute
              ? "flex-1 p-2.5 md:p-3.5 max-w-[1800px] w-full mx-auto"
              : "flex-1 p-4 md:p-6 max-w-[1640px] w-full mx-auto"
          } ${introActive ? "opacity-0" : "dashboard-reveal-main"}`}
        >
          <DashboardRevealProvider value={{ revealReady: !introActive, revealCycle }}>
            {children}
          </DashboardRevealProvider>
        </main>
      </div>

      {/* HELP & DOCUMENTATION MODAL */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-3">
              <h3 className="text-lg font-semibold text-[#111827]">
                Buildora AI Documentation
              </h3>
              <button
                onClick={() => setShowHelp(false)}
                className="p-1.5 rounded-full hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-[#4B5563]">
              <p>
                <strong>1. Multi-Agent Studio:</strong> Sending a prompt generates full-stack source
                files via Planner, Database, Backend, Frontend, Testing (esbuild), and Security agents.
              </p>
              <p>
                <strong>2. Localhost Runtime &amp; Files:</strong> Immediately after generation completes
                in local studio mode, Buildora writes all generated files to disk under{" "}
                <code>.buildora-workspaces/&lt;projectId&gt;</code> and runs the website on a live{" "}
                <code>http://localhost:&lt;port&gt;</code> server.
              </p>
              <p>
                <strong>3. Live Preview &amp; Monaco Editor:</strong> Inspect, edit, create, or delete
                files live; saving syncs Cloud Firestore, preview bundling, and localhost files automatically.
              </p>
              <p>
                <strong>4. Environment Setup:</strong> Manage AI provider keys under{" "}
                <Link
                  href="/dashboard/integrations"
                  onClick={() => setShowHelp(false)}
                  className="text-indigo-600 underline"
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
