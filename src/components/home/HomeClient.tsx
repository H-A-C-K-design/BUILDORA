"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowRight,
  RefreshCw,
  X,
  Database,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  Terminal,
  Github,
  Globe,
  BookOpen,
  ChevronUp,
  ChevronDown,
  Check,
} from "lucide-react";
import { CREDIT_PLANS, CREDIT_RESET_HOURS } from "@/lib/credits";
import type { HomepageTelemetry } from "@/lib/public/showcase";
import {
  Reveal,
  SplitWordmark,
  CountUpMetric,
  FourPointStar,
} from "./RevealPrimitives";
import CodingSections from "./CodingSections";
import BuildoraLogo from "@/components/BuildoraLogo";

interface HomeClientProps {
  initialTelemetry: HomepageTelemetry;
  isAuthenticated: boolean;
}

export default function HomeClient({
  initialTelemetry,
  isAuthenticated,
}: HomeClientProps) {
  const [telemetry, setTelemetry] = useState<HomepageTelemetry>(initialTelemetry);
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const [activePage, setActivePage] = useState<string>("01");

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-page]"));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const p = entry.target.getAttribute("data-page");
            if (p) setActivePage(p);
          }
        }
      },
      { threshold: 0.25 }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const jumpToPage = (pageNum: number) => {
    const padded = String(Math.max(1, Math.min(20, pageNum))).padStart(2, "0");
    const target = document.querySelector<HTMLElement>(`[data-page="${padded}"]`);
    target?.scrollIntoView({ behavior: "smooth" });
  };

  const refreshTelemetry = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/public/showcase", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as HomepageTelemetry;
        setTelemetry(data);
      }
    } catch {
      // Keep current snapshot on transient error
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const onFocus = () => {
      void refreshTelemetry();
    };
    window.addEventListener("focus", onFocus);
    const interval = setInterval(() => {
      void refreshTelemetry();
    }, 20000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
    };
  }, [refreshTelemetry]);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setPointerOffset({ x: nx * 14, y: ny * 10 });
  };

  const primaryProject = telemetry.featuredProjects[0];
  const secondaryProject = telemetry.featuredProjects[1];
  const tertiaryProject = telemetry.featuredProjects[2];

  const primaryCtaHref = isAuthenticated ? "/dashboard/projects/new" : "/register";
  const dashboardHref = isAuthenticated ? "/dashboard" : "/login";

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] relative">
      {/* COMPACT OBSIDIAN MENU PANEL */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-start justify-end p-3 sm:p-5"
          onClick={() => setMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[340px] max-h-[calc(100vh-2rem)] bg-[#0D0E12] text-[#EFECE6] border border-white/20 rounded-xl shadow-2xl flex flex-col justify-between p-5 overflow-y-auto overflow-x-hidden"
          >
            <div
              className="absolute inset-0 opacity-45 bg-cover bg-center pointer-events-none rounded-xl"
              style={{ backgroundImage: "url('/images/mobile-menu-bg.jpg')" }}
            />
            <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-3">
              <span className="font-wordmark text-sm tracking-[0.08em] inline-flex items-center gap-2">
                <BuildoraLogo size={24} />
                <span>BUILDORA</span>
              </span>
              <button
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-1.5 font-mono-label text-[10px] tracking-[0.18em] uppercase px-2.5 py-1 border border-white/25 hover:bg-white hover:text-[#141414] transition-colors cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-3.5 h-3.5" />
                CLOSE
              </button>
            </div>

            <nav className="relative z-10 py-4 space-y-4">
              <ul className="space-y-1.5 font-display text-lg sm:text-xl uppercase tracking-tight">
                {[
                  { label: "HOME & HERO", href: "#top" },
                  { label: "AI WEB PIPELINE", href: "#page-06" },
                  { label: "MULTI-AGENTS", href: "#page-07" },
                  { label: "GEMINI · OPENAI · CLAUDE", href: "#page-09" },
                  { label: "MONACO & SECURITY", href: "#page-12" },
                  { label: "PLANS & PRICING", href: "#plans" },
                  { label: "REVEAL LAB", href: "#page-19" },
                  { label: "DASHBOARD", href: dashboardHref },
                ].map((item, idx) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="group flex items-center justify-between gap-3 py-1 px-1.5 rounded hover:bg-white/5 hover:text-[#E5A9AA] transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-label text-[10px] text-white/50 shrink-0">
                          0{idx + 1}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="border-t border-white/15 pt-3 space-y-2.5">
                <p className="font-mono-label text-[9px] uppercase tracking-[0.18em] text-white">
                  / LIVE STUDIO TELEMETRY
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-label text-[9px] uppercase tracking-[0.12em] text-white/70">
                  <p>
                    DB: {telemetry.connected ? "LIVE" : telemetry.configured ? "DOWN" : "PENDING"}
                  </p>
                  <p>PROJECTS: {telemetry.metrics.projectsBuilt}</p>
                  <p>FILES: {telemetry.metrics.generatedFiles}</p>
                  <p>GEMINI: {telemetry.geminiConfigured ? "ACTIVE" : "OFF"}</p>
                  <p>OPENAI: {telemetry.openaiConfigured ? "ACTIVE" : "OPT"}</p>
                  <p>CLAUDE: {telemetry.anthropicConfigured ? "ACTIVE" : "OPT"}</p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href={primaryCtaHref}
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-[#6F0D10] hover:bg-[#891115] text-[#EFECE6] px-3.5 py-2 font-mono-label text-[10px] tracking-[0.14em] uppercase transition-colors"
                  >
                    {isAuthenticated ? "NEW PROJECT" : "CREATE ACCOUNT"}
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                  <Link
                    href={dashboardHref}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex items-center justify-center border border-white/30 hover:bg-white hover:text-[#141414] px-3.5 py-2 font-mono-label text-[10px] tracking-[0.14em] uppercase transition-colors"
                  >
                    {isAuthenticated ? "DASHBOARD" : "SIGN IN"}
                  </Link>
                </div>
              </div>
            </nav>

            <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-3">
              <span className="font-mono-label text-[9px] tracking-[0.16em] text-white/60 uppercase">
                BUILDORA AI STUDIO
              </span>
              <BuildoraLogo size={20} />
            </div>
          </div>
        </div>
      )}

      {/* 1. TOP NAVIGATION BAR */}
      <header
        id="top"
        className="w-full border-b border-[#141414]/12 bg-[#EFECE6]/95 backdrop-blur-sm sticky top-0 z-40"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="font-wordmark text-sm md:text-base tracking-[0.06em] flex items-center gap-2"
          >
            <BuildoraLogo size={32} priority />
            <span>BUILDORA</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                telemetry.connected ? "bg-emerald-600" : "bg-[#6F0D10]"
              }`}
              title={
                telemetry.connected
                  ? "Connected to Firebase Cloud Firestore"
                  : "Firebase awaiting configuration"
              }
            />
          </Link>

          <nav
            className="hidden md:flex items-center gap-7 lg:gap-10 font-mono-label text-[11px] tracking-[0.16em] uppercase text-[#141414]/80"
            aria-label="Primary"
          >
            <a href="#product" className="hover:text-[#6F0D10] transition-colors">
              PRODUCT
            </a>
            <a href="#page-07" className="hover:text-[#6F0D10] transition-colors">
              AGENTS
            </a>
            <a href="#page-09" className="hover:text-[#6F0D10] transition-colors">
              MODELS
            </a>
            <a href="#page-12" className="hover:text-[#6F0D10] transition-colors">
              CODE
            </a>
            <a href="#plans" className="hover:text-[#6F0D10] transition-colors">
              PLANS
            </a>
            <Link
              href={dashboardHref}
              className="hover:text-[#6F0D10] transition-colors font-semibold text-[#141414]"
            >
              {isAuthenticated ? "DASHBOARD" : "STUDIO LOGIN"}
            </Link>
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href={dashboardHref}
              className="hidden sm:inline-flex items-center gap-1.5 border border-[#141414]/20 px-3 py-1.5 font-mono-label text-[10px] tracking-[0.16em] uppercase hover:bg-[#141414] hover:text-[#EFECE6] transition-colors"
            >
              {isAuthenticated ? "OPEN WORKSPACE" : "SIGN IN"}
            </Link>
            <button
              onClick={() => setMenuOpen(true)}
              className="flex items-center gap-3 font-mono-label text-[11px] tracking-[0.18em] uppercase hover:text-[#6F0D10] transition-colors cursor-pointer"
              aria-label="Open menu"
            >
              <span className="flex flex-col gap-1.5 w-5">
                <span className="block h-[1.5px] w-full bg-current" />
                <span className="block h-[1.5px] w-full bg-current" />
              </span>
              <span>MENU</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. HERO HEADER & GIANT WORDMARK (PAGE 01) */}
      <section data-page="01" className="max-w-[1440px] mx-auto px-5 md:px-10 pt-6 md:pt-8 pb-5 relative overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-4">
          {/* Top-left editorial slogan & studio spec */}
          <div className="md:col-span-7 space-y-4">
            <Reveal variant="curtain-left" durationMs={850} immediate>
              <div className="font-mono-label text-sm md:text-[15px] leading-[1.45] tracking-[0.14em] uppercase text-[#141414]">
                <p className="font-semibold">/ CRAFTING</p>
                <p className="pl-5 font-medium">INTELLIGENT APPS</p>
                <p className="pl-5 font-medium">BEYOND ORDINARY.</p>
              </div>
            </Reveal>

            <Reveal variant="fade-rise" delayMs={180} immediate>
              <div className="pl-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-mono-label tracking-[0.16em] uppercase text-[#5C5953]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      telemetry.connected ? "bg-emerald-600" : "bg-[#6F0D10]"
                    }`}
                  />
                  {telemetry.connected
                    ? `STUDIO LIVE · ${telemetry.metrics.projectsBuilt} PROJECTS`
                    : "AUTONOMOUS AI BUILDER"}
                </span>
                <span>·</span>
                <span>GEMINI 4 · MONACO · CLOUD FIRESTORE</span>
                <Link
                  href={primaryCtaHref}
                  className="text-[#6F0D10] font-semibold hover:underline inline-flex items-center gap-1"
                >
                  {isAuthenticated ? "NEW BUILD" : "LAUNCH STUDIO"}
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </Reveal>
          </div>

          {/* Top-right Orbital Emblem */}
          <div className="md:col-span-5 flex justify-end relative">
            <div className="relative w-36 h-36 md:w-44 md:h-44 flex items-center justify-center">
              <svg
                viewBox="0 0 220 220"
                className="w-full h-full overflow-visible pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="110"
                  cy="110"
                  r="102"
                  fill="none"
                  stroke="#141414"
                  strokeOpacity="0.24"
                  strokeWidth="1"
                  className="animate-orbital-trace"
                />
                <circle cx="38" cy="38" r="3.5" fill="#6F0D10" />
                {/* Vertical geometric guide extending into teal showcase */}
                <line
                  x1="184"
                  y1="108"
                  x2="184"
                  y2="380"
                  stroke="#141414"
                  strokeOpacity="0.16"
                  strokeWidth="1"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                <Reveal variant="fade-rise" delayMs={150} immediate>
                  <div className="font-mono-label text-[10px] leading-[1.45] tracking-[0.16em] uppercase text-[#141414]/85">
                    <p>A</p>
                    <p>PLATFORM</p>
                    <p>FOR A</p>
                    <p>BOLDER</p>
                    <p>TOMORROW</p>
                    <span className="block w-5 h-px bg-[#141414]/40 mx-auto my-2" />
                    <p className="font-semibold">
                      {telemetry.connected && telemetry.metrics.projectsBuilt > 0
                        ? `LIVE · ${telemetry.metrics.projectsBuilt} APPS`
                        : "EST. 2025"}
                    </p>
                  </div>
                </Reveal>
              </div>
            </div>
          </div>
        </div>

        {/* Giant BUILDORA Wordmark + Crimson 4-Point Star */}
        <div className="mt-1 md:-mt-5 flex items-end justify-between gap-2 sm:gap-4 min-w-0">
          <h1
            className="font-wordmark uppercase tracking-[0.02em] leading-[0.88] text-[clamp(1.7rem,9.5vw,8.8rem)] text-[#141414] select-none min-w-0 flex-1"
            style={{ WebkitTextStroke: "1px #141414" }}
          >
            <SplitWordmark text="BUILDORA" />
          </h1>
          <div className="pb-1 md:pb-3 pr-1 sm:pr-2 md:pr-8 shrink-0">
            <FourPointStar
              className="w-6 h-6 sm:w-8 sm:h-8 md:w-12 md:h-12"
              color="#6F0D10"
              animated
            />
          </div>
        </div>
      </section>

      {/* 3. HERO PETROL-TEAL SHOWCASE BAND (#0D343E) (PAGE 02) */}
      <section
        id="product"
        data-page="02"
        onMouseMove={handleHeroMouseMove}
        className="w-full bg-[#0D343E] text-[#EFECE6] relative overflow-hidden border-y border-[#141414]/15"
      >
        {/* Subtle vertical geometric line matching image */}
        <div
          className="hidden lg:block absolute top-0 bottom-0 right-[9.5%] w-px bg-white/15 pointer-events-none z-10"
          aria-hidden="true"
        />

        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-10 md:py-14 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left stacked services */}
            <div className="lg:col-span-3 z-20 space-y-1.5 font-mono-label text-[11px] tracking-[0.16em] uppercase text-[#EFECE6]/85">
              {[
                "AI APP BUILDER",
                "FULL-STACK CODE",
                "DATABASE & AUTH",
                "SECURITY & DEPLOY",
              ].map((item, idx) => (
                <Reveal key={item} variant="curtain-left" delayMs={120 + idx * 80} immediate>
                  <p>{item}</p>
                </Reveal>
              ))}
              <Reveal variant="line-expand" delayMs={480} immediate>
                <span className="block w-8 h-px bg-[#EFECE6]/45 mt-3" />
              </Reveal>
            </div>

            {/* Center 3D Sculptural Artwork */}
            <div className="lg:col-span-6 relative flex items-center justify-center">
              <Reveal variant="iris-reveal" durationMs={1100} immediate className="w-full">
                <div
                  className="relative w-full aspect-[16/9] overflow-hidden rounded-[2px]"
                  style={{
                    transform: `translate3d(${pointerOffset.x}px, ${pointerOffset.y}px, 0)`,
                    transition: "transform 350ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  <img
                    src="/images/hero-sculpture.jpg"
                    alt="Buildora AI sculptural glass and porcelain studio form"
                    className="w-full h-full object-cover scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D343E]/40 via-transparent to-[#0D343E]/40" />
                </div>
              </Reveal>
            </div>

            {/* Right column & CTA */}
            <div className="lg:col-span-3 z-20 flex flex-col justify-between h-full gap-10 lg:items-end">
              <Reveal variant="fade-rise" delayMs={250} immediate className="lg:text-left w-full lg:w-auto">
                <div className="font-mono-label text-[11px] leading-relaxed tracking-[0.16em] uppercase text-[#EFECE6]/85">
                  <p>IDEAS</p>
                  <p>APPS</p>
                  <p>EXPERIENCES</p>
                  <span className="block w-8 h-px bg-[#EFECE6]/45 mt-3" />
                </div>
              </Reveal>

              <Reveal variant="curtain-up" delayMs={360} immediate className="w-full lg:w-auto">
                <div className="flex flex-col gap-2.5 items-start lg:items-end">
                  <a
                    href="#work"
                    className="group inline-flex items-center justify-between gap-6 bg-[#EFECE6] hover:bg-white text-[#141414] px-6 py-4 font-mono-label text-[11px] tracking-[0.16em] uppercase transition-all shadow-lg"
                  >
                    <span>EXPLORE OUR WORK</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </a>
                  <Link
                    href={dashboardHref}
                    className="inline-flex items-center gap-2 text-[10px] font-mono-label tracking-[0.16em] uppercase text-[#EFECE6]/75 hover:text-white transition-colors"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    {isAuthenticated ? "LAUNCH BUILDER WORKSPACE" : "SIGN IN TO DASHBOARD"}
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* 4. EDITORIAL SPLIT SECTION (01 ARTWORK + / ABOUT + LIVE DASHBOARD SYNC) (PAGE 03) */}
      <section
        id="about"
        data-page="03"
        className="max-w-[1440px] mx-auto border-b border-[#141414]/15"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 50%: Framed Macro Sculpture 01 */}
          <div className="lg:col-span-6 p-5 md:p-8 lg:border-r border-[#141414]/15">
            <Reveal variant="iris-reveal" durationMs={1050}>
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#DCD8CF] border border-[#141414]/10">
                <img
                  src="/images/about-macro.jpg"
                  alt="Macro view of crimson glass and ivory porcelain architecture"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute top-4 left-4 font-mono-label text-[10px] tracking-[0.16em] uppercase text-[#141414]/85 bg-[#EFECE6]/80 px-2 py-1">
                  BUILDORA ©2026
                </div>
                <div className="absolute top-4 right-4 font-mono-label text-[11px] tracking-[0.14em] text-[#141414]/85 bg-[#EFECE6]/80 px-2 py-1">
                  / 01
                </div>
                <div className="absolute bottom-4 left-4 font-mono-label text-[10px] leading-relaxed tracking-[0.16em] uppercase text-[#141414]/90 bg-[#EFECE6]/85 px-2.5 py-1.5">
                  <p>CLEAN ARCHITECTURE</p>
                  <p>BOLD APPLICATIONS</p>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Right 50%: / ABOUT + Inset Card + Live Dashboard Sync */}
          <div className="lg:col-span-6 p-5 md:p-8 lg:p-10 flex flex-col justify-between gap-8">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
              {/* Headline & narrative */}
              <div className="sm:col-span-7 space-y-5">
                <Reveal variant="curtain-left">
                  <p className="font-mono-label text-[11px] tracking-[0.18em] uppercase text-[#6F0D10]">
                    / ABOUT
                  </p>
                </Reveal>
                <Reveal variant="curtain-up" delayMs={100}>
                  <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95] tracking-tight text-[#141414]">
                    AN AI STUDIO FOR MODERN BUILDERS.
                  </h2>
                </Reveal>
                <Reveal variant="fade-rise" delayMs={220}>
                  <p className="text-sm leading-relaxed text-[#4A4843]">
                    We architect full-stack web applications, Cloud Firestore &amp; PostgreSQL schemas,
                    Monaco-editable codebases, and security-verified cloud deployments
                    with autonomous multi-agent precision.
                  </p>
                </Reveal>
              </div>

              {/* Right inset card + vertical services */}
              <div className="sm:col-span-5 space-y-5">
                <Reveal variant="scale-in" delayMs={180}>
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#0D343E] border border-[#141414]/15">
                    <img
                      src="/images/hero-sculpture.jpg"
                      alt="Studio sculptural emblem"
                      className="w-full h-full object-cover object-center scale-125"
                    />
                    <div className="absolute top-3 right-3">
                      <FourPointStar className="w-5 h-5" color="#EFECE6" />
                    </div>
                  </div>
                </Reveal>

                <Reveal variant="fade-rise" delayMs={280}>
                  <div className="font-mono-label text-[10px] leading-relaxed tracking-[0.16em] uppercase text-[#141414]/85 space-y-1">
                    <p>AI WEBSITE BUILDER</p>
                    <p>MONACO CODE EDITOR</p>
                    <p>CLOUD FIRESTORE &amp; SQL</p>
                    <p>SECURITY &amp; DEPLOYMENT</p>
                    <span className="block w-7 h-px bg-[#141414]/40 mt-2" />
                  </div>
                </Reveal>
              </div>
            </div>

            {/* LIVE DASHBOARD TELEMETRY SYNC STRIP */}
            <Reveal variant="fade-rise" delayMs={320}>
              <div className="border-t border-[#141414]/15 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono-label text-[10px] tracking-[0.16em] uppercase">
                    <Database className="w-3.5 h-3.5 text-[#6F0D10]" />
                    <span>
                      DASHBOARD SYNC:{" "}
                      {telemetry.connected
                        ? `CONNECTED · ${telemetry.metrics.projectsBuilt} PROJECTS · ${telemetry.metrics.generatedFiles} FILES`
                        : telemetry.configured
                        ? "DATABASE CONNECTION ERROR"
                        : "AWAITING FIREBASE CONFIG IN .ENV.LOCAL"}
                    </span>
                  </div>
                  {telemetry.recentActivity[0] ? (
                    <p className="font-mono-label text-[10px] text-[#5C5953] truncate max-w-md">
                      LATEST AGENT: [{telemetry.recentActivity[0].agentName}]{" "}
                      {telemetry.recentActivity[0].projectName} —{" "}
                      {telemetry.recentActivity[0].summary}
                    </p>
                  ) : (
                    <p className="font-mono-label text-[10px] text-[#5C5953]">
                      {telemetry.connected
                        ? "Database connected. Create a project in the dashboard to stream live updates here."
                        : "Configure Firebase Auth/Firestore & Gemini API in .env.local to sync real studio metrics."}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => void refreshTelemetry()}
                    className="inline-flex items-center gap-1.5 border border-[#141414]/20 px-2.5 py-1.5 font-mono-label text-[10px] tracking-[0.12em] uppercase hover:bg-[#141414] hover:text-[#EFECE6] transition-colors cursor-pointer"
                    title="Sync latest metrics from dashboard database"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`}
                    />
                    SYNC
                  </button>
                  <Link
                    href={dashboardHref}
                    className="inline-flex items-center gap-1.5 bg-[#141414] text-[#EFECE6] px-3 py-1.5 font-mono-label text-[10px] tracking-[0.12em] uppercase hover:bg-[#6F0D10] transition-colors"
                  >
                    DASHBOARD
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 5. DEEP CRIMSON STATISTICS BAND (#6F0D10) — LIVE FROM DASHBOARD (PAGE 04) */}
      <section data-page="04" className="w-full bg-[#6F0D10] text-[#EFECE6] py-12 md:py-16 border-b border-[#141414]/15">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 space-y-4">
              <Reveal variant="curtain-up">
                <h2 className="font-display text-3xl md:text-4xl lg:text-[2.7rem] font-bold uppercase leading-[0.95] tracking-tight">
                  NUMBERS THAT TELL OUR STORY.
                </h2>
              </Reveal>
              <Reveal variant="line-expand" delayMs={200}>
                <span className="block w-14 h-[2px] bg-[#EFECE6]/70" />
              </Reveal>
              <p className="font-mono-label text-[10px] tracking-[0.16em] uppercase text-[#EFECE6]/70">
                {telemetry.connected
                  ? "LIVE TELEMETRY FROM BUILDORA CLOUD FIRESTORE"
                  : "UNCONFIGURED · CONNECT FIREBASE TO STREAM LIVE METRICS"}
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/20">
              <div className="py-4 sm:py-0 sm:px-8">
                <div className="font-display text-5xl md:text-6xl font-bold tracking-tight">
                  <CountUpMetric
                    value={telemetry.metrics.projectsBuilt}
                    suffix="+"
                    showPlaceholder={!telemetry.connected}
                  />
                </div>
                <p className="mt-2 font-mono-label text-[11px] leading-relaxed tracking-[0.16em] uppercase text-[#EFECE6]/85">
                  PROJECTS BUILT
                  <br />
                  IN WORKSPACE
                </p>
              </div>

              <div className="py-4 sm:py-0 sm:px-8">
                <div className="font-display text-5xl md:text-6xl font-bold tracking-tight">
                  <CountUpMetric
                    value={telemetry.metrics.generatedFiles}
                    suffix="+"
                    showPlaceholder={!telemetry.connected}
                  />
                </div>
                <p className="mt-2 font-mono-label text-[11px] leading-relaxed tracking-[0.16em] uppercase text-[#EFECE6]/85">
                  SOURCE FILES
                  <br />
                  GENERATED &amp; SAVED
                </p>
              </div>

              <div className="py-4 sm:py-0 sm:px-8">
                <div className="font-display text-5xl md:text-6xl font-bold tracking-tight">
                  <CountUpMetric
                    value={
                      telemetry.metrics.securityScansRun +
                      telemetry.metrics.deploymentsLive
                    }
                    suffix="+"
                    showPlaceholder={!telemetry.connected}
                  />
                </div>
                <p className="mt-2 font-mono-label text-[11px] leading-relaxed tracking-[0.16em] uppercase text-[#EFECE6]/85">
                  AUDITS &amp; LIVE
                  <br />
                  DEPLOYMENTS
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. SELECTED WORK ASYMMETRIC BENTO GRID (LIVE FROM DASHBOARD PROJECTS) (PAGE 05) */}
      <section
        id="work"
        data-page="05"
        className="max-w-[1440px] mx-auto px-5 md:px-10 py-12 md:py-16 border-b border-[#141414]/15"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <Reveal variant="curtain-left">
            <p className="font-mono-label text-[11px] tracking-[0.18em] uppercase text-[#141414]/85">
              / SELECTED WORK
              {telemetry.featuredProjects.length > 0
                ? ` — SYNCED (${telemetry.featuredProjects.length} LIVE PROJECTS)`
                : ""}
            </p>
          </Reveal>

          <Link
            href={primaryCtaHref}
            className="font-mono-label text-[10px] tracking-[0.16em] uppercase text-[#6F0D10] hover:underline inline-flex items-center gap-1.5"
          >
            {telemetry.featuredProjects.length > 0
              ? "MANAGE FEATURED PROJECTS IN DASHBOARD"
              : "BUILD FIRST PROJECT IN STUDIO"}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Card 01 — Tall Left Monolith */}
          <div className="lg:col-span-7">
            <Reveal variant="iris-reveal" durationMs={1000} className="h-full">
              <Link
                href={
                  primaryProject
                    ? `/dashboard/projects/${primaryProject.id}/builder`
                    : primaryCtaHref
                }
                className="group relative block w-full h-[360px] md:h-[460px] overflow-hidden bg-[#0E1318] text-[#EFECE6]"
              >
                <img
                  src="/images/work-identity.jpg"
                  alt={primaryProject?.name ?? "Buildora Smoked Obsidian Monolith"}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                {/* Top-right circular arrow */}
                <span className="absolute top-5 right-5 w-10 h-10 rounded-full border border-white/40 flex items-center justify-center group-hover:bg-[#EFECE6] group-hover:text-[#141414] transition-all">
                  <ArrowRight className="w-4 h-4" />
                </span>

                {/* Centered wordmark over smoked glass panel */}
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center pointer-events-none">
                  <span className="font-wordmark text-xl md:text-3xl tracking-[0.14em] uppercase text-white/95 drop-shadow">
                    {primaryProject ? primaryProject.name : "BUILDORA"}
                  </span>
                  {primaryProject && (
                    <span className="mt-2 font-mono-label text-[10px] tracking-[0.2em] uppercase bg-black/50 border border-white/20 px-2.5 py-1">
                      {primaryProject.deploymentStatus.replace("_", " ")}
                    </span>
                  )}
                </div>

                {/* Bottom-left metadata */}
                <div className="absolute bottom-5 left-5 font-mono-label text-[11px] leading-relaxed tracking-[0.16em] uppercase">
                  <p className="text-white/60 mb-1">01</p>
                  <p className="font-semibold">
                    {primaryProject
                      ? primaryProject.applicationType
                      : "FULL-STACK AI BUILDER"}
                  </p>
                  <p className="text-white/75">
                    {primaryProject ? primaryProject.framework : "NEXT.JS & GEMINI 4"}
                  </p>
                </div>
              </Link>
            </Reveal>
          </div>

          {/* Cards 02 & 03 — Stacked Right Column */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Card 02 */}
            <Reveal variant="tilt-up" delayMs={150}>
              <Link
                href={
                  secondaryProject
                    ? `/dashboard/projects/${secondaryProject.id}/builder`
                    : isAuthenticated
                    ? "/dashboard/builder"
                    : primaryCtaHref
                }
                className="group relative block w-full h-[220px] overflow-hidden bg-[#120D10] text-[#EFECE6]"
              >
                <img
                  src="/images/work-mobile.jpg"
                  alt={secondaryProject?.name ?? "Live Responsive Preview"}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-transparent" />

                <span className="absolute top-4 left-5 font-mono-label text-[11px] tracking-[0.16em] text-white/70">
                  02
                </span>
                <span className="absolute top-4 right-5 w-9 h-9 rounded-full border border-white/40 flex items-center justify-center group-hover:bg-[#EFECE6] group-hover:text-[#141414] transition-all">
                  <ArrowRight className="w-4 h-4" />
                </span>

                <div className="absolute bottom-4 left-5 font-mono-label text-[11px] leading-relaxed tracking-[0.16em] uppercase">
                  <p className="font-semibold">
                    {secondaryProject
                      ? secondaryProject.name
                      : "UI / UX & MONACO WORKSPACE"}
                  </p>
                  <p className="text-white/75">
                    {secondaryProject
                      ? `${secondaryProject.applicationType} · ${secondaryProject.framework}`
                      : "LIVE SANDBOXED PREVIEW"}
                  </p>
                </div>
              </Link>
            </Reveal>

            {/* Card 03 */}
            <Reveal variant="curtain-up" delayMs={250}>
              <Link
                href={
                  tertiaryProject
                    ? `/dashboard/projects/${tertiaryProject.id}/builder`
                    : isAuthenticated
                    ? "/dashboard/security"
                    : primaryCtaHref
                }
                className="group relative block w-full h-[220px] overflow-hidden bg-[#0E1318] text-[#EFECE6]"
              >
                <img
                  src="/images/work-architecture.jpg"
                  alt={tertiaryProject?.name ?? "Security Center and Deployment Architecture"}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-transparent" />

                <span className="absolute top-4 left-5 font-mono-label text-[11px] tracking-[0.16em] text-white/70">
                  03
                </span>
                <span className="absolute top-4 right-5 w-9 h-9 rounded-full border border-white/40 flex items-center justify-center group-hover:bg-[#EFECE6] group-hover:text-[#141414] transition-all">
                  <ArrowRight className="w-4 h-4" />
                </span>

                <div className="absolute bottom-4 left-5 font-mono-label text-[11px] leading-relaxed tracking-[0.16em] uppercase">
                  <p className="font-semibold">
                    {tertiaryProject
                      ? tertiaryProject.name
                      : "SECURITY & CLOUD DEPLOY"}
                  </p>
                  <p className="text-white/75">
                    {tertiaryProject
                      ? `${tertiaryProject.applicationType} · ${tertiaryProject.deploymentStatus}`
                      : "POSTGRESQL · VERCEL · AUDITS"}
                  </p>
                </div>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* PAGES 06–19: CODING ARCHITECTURE, MULTI-AGENTS, GEMINI / OPENAI / CLAUDE & REVEAL LAB */}
      <CodingSections telemetry={telemetry} isAuthenticated={isAuthenticated} />

      {/* PLANS & PRICING SECTION */}
      <section
        id="plans"
        className="w-full border-y border-[#141414]/15 bg-[#E7E2D8]/55 py-16 md:py-20"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#141414]/15 pb-6">
            <div className="space-y-3">
              <Reveal variant="curtain-left">
                <p className="font-mono-label text-[11px] tracking-[0.18em] uppercase text-[#6F0D10]">
                  / TRANSPARENT PLANS &amp; CREDITS
                </p>
              </Reveal>
              <Reveal variant="curtain-up" delayMs={80}>
                <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold uppercase leading-[0.94] tracking-tight">
                  SIMPLE PRICING.
                  <br />
                  {CREDIT_RESET_HOURS}-HOUR RESET.
                </h2>
              </Reveal>
            </div>
            <Reveal variant="fade-rise" delayMs={160} className="max-w-md space-y-2">
              <p className="text-xs sm:text-sm text-[#4A4843] leading-relaxed">
                Start free with 8 credits every {CREDIT_RESET_HOURS} hours or upgrade via
                zero-commission UPIPay checkout. Paid credits unlock strictly after payment
                verification.
              </p>
              <Link
                href={isAuthenticated ? "/dashboard/plans" : "/login"}
                className="inline-flex items-center gap-1.5 font-mono-label text-[10px] tracking-[0.16em] uppercase text-[#6F0D10] hover:underline"
              >
                <span>{isAuthenticated ? "MANAGE YOUR PLAN" : "SIGN IN TO UPGRADE"}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CREDIT_PLANS.map((plan, idx) => {
              const isFeatured = plan.id === "pro";
              const ctaHref =
                plan.id === "free"
                  ? isAuthenticated
                    ? "/dashboard/plans"
                    : "/register"
                  : isAuthenticated
                  ? "/dashboard/plans"
                  : "/login";

              return (
                <Reveal
                  key={plan.id}
                  variant="tilt-up"
                  delayMs={idx * 100}
                  className="h-full"
                >
                  <div
                    className={`h-full flex flex-col justify-between p-7 md:p-8 border transition-transform duration-300 hover:-translate-y-1 ${
                      isFeatured
                        ? "bg-[#0D343E] text-[#EFECE6] border-[#0D343E] shadow-2xl"
                        : "bg-[#EFECE6] text-[#141414] border-[#141414]/20 shadow-xs"
                    }`}
                  >
                    <div className="space-y-6">
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`font-mono-label text-[10px] tracking-[0.18em] uppercase ${
                            isFeatured ? "text-[#EFECE6]/70" : "text-[#5C5953]"
                          }`}
                        >
                          0{idx + 1} / {plan.name.toUpperCase()}
                        </span>
                        {plan.badge && (
                          <span
                            className={`px-2.5 py-0.5 font-mono-label text-[10px] tracking-[0.14em] uppercase ${
                              isFeatured
                                ? "bg-[#6F0D10] text-[#EFECE6]"
                                : "bg-[#141414] text-[#EFECE6]"
                            }`}
                          >
                            {plan.badge}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-5xl font-bold tracking-tight">
                            {plan.priceLabel}
                          </span>
                          <span
                            className={`font-mono-label text-[11px] uppercase tracking-[0.12em] ${
                              isFeatured ? "text-[#EFECE6]/65" : "text-[#5C5953]"
                            }`}
                          >
                            {plan.billingCycle}
                          </span>
                        </div>
                        <p
                          className={`text-xs leading-relaxed ${
                            isFeatured ? "text-[#EFECE6]/80" : "text-[#4A4843]"
                          }`}
                        >
                          {plan.description}
                        </p>
                      </div>

                      <div
                        className={`px-4 py-3 border flex items-center justify-between font-mono-label text-[11px] tracking-[0.12em] uppercase ${
                          isFeatured
                            ? "border-white/20 bg-white/10 text-[#EFECE6]"
                            : "border-[#141414]/15 bg-white/60 text-[#141414]"
                        }`}
                      >
                        <span>ALLOWANCE</span>
                        <span className="font-semibold">
                          {plan.maxCredits} CREDITS / {CREDIT_RESET_HOURS}H
                        </span>
                      </div>

                      <ul className="space-y-2.5">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5 text-xs">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                isFeatured ? "text-emerald-300" : "text-[#6F0D10]"
                              }`}
                            />
                            <span
                              className={
                                isFeatured ? "text-[#EFECE6]/90" : "text-[#2B2926]"
                              }
                            >
                              {feat}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-8">
                      <Link
                        href={ctaHref}
                        className={`group w-full inline-flex items-center justify-between px-5 py-3.5 font-mono-label text-[11px] tracking-[0.16em] uppercase transition-colors ${
                          isFeatured
                            ? "bg-[#6F0D10] hover:bg-[#891115] text-[#EFECE6]"
                            : "bg-[#141414] hover:bg-[#6F0D10] text-[#EFECE6]"
                        }`}
                      >
                        <span>
                          {plan.id === "free"
                            ? isAuthenticated
                              ? "OPEN FREE PLAN"
                              : "START FREE"
                            : `UPGRADE TO ${plan.name.toUpperCase()}`}
                        </span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </Link>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>

          <p className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-[#5C5953] text-center">
            ALL PLANS RESET EVERY {CREDIT_RESET_HOURS} HOURS · UPGRADE ALERTS TRIGGER AT 8/8, 20/20 &amp; 30/30 · VERIFIED UPIPAY CHECKOUT
          </p>
        </div>
      </section>

      {/* PAGE 20. LET'S CREATE / DUAL IPHONE SHOWCASE & EDITORIAL FOOTER */}
      <footer data-page="20" className="max-w-[1440px] mx-auto px-5 md:px-10 pt-16 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left CTA & Contact */}
          <div className="lg:col-span-4 space-y-6">
            <Reveal variant="curtain-left">
              <p className="font-mono-label text-[11px] tracking-[0.18em] uppercase text-[#6F0D10]">
                / LET&apos;S CREATE
              </p>
            </Reveal>

            <Reveal variant="curtain-up" delayMs={100}>
              <h2 className="font-display text-5xl md:text-6xl font-bold uppercase leading-[0.92] tracking-tight">
                IDEAS
                <br />
                INTO
                <br />
                IMPACT.
              </h2>
            </Reveal>

            <Reveal variant="line-expand" delayMs={220}>
              <span className="block w-14 h-[2px] bg-[#141414]" />
            </Reveal>

            <Reveal variant="fade-rise" delayMs={260}>
              <Link
                href={primaryCtaHref}
                className="group inline-flex items-center justify-between gap-6 bg-[#6F0D10] hover:bg-[#891115] text-[#EFECE6] px-7 py-4 font-mono-label text-[11px] tracking-[0.16em] uppercase transition-all shadow-md"
              >
                <span>START A PROJECT</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </Reveal>

            <div className="pt-4 font-mono-label text-[11px] leading-relaxed tracking-[0.14em] uppercase text-[#4A4843]">
              <p>HELLO@BUILDORA.AI</p>
              <p>
                {telemetry.connected
                  ? `ACTIVE STUDIO · ${telemetry.metrics.activeBuilders} REGISTERED BUILDERS`
                  : "NEXT.JS · POSTGRESQL · GEMINI 4"}
              </p>
            </div>
          </div>

          {/* Center Interactive Dual-iPhone Showcase */}
          <div className="lg:col-span-5 flex items-center justify-center gap-4 md:gap-5 py-4">
            {/* Phone 1 — Light Mobile Homepage Preview */}
            <Reveal variant="tilt-up" delayMs={150}>
              <div className="w-[185px] sm:w-[210px] rounded-[30px] bg-[#141414] p-2.5 shadow-2xl border border-[#2D2D2D] -translate-y-3">
                <div className="rounded-[22px] bg-[#EFECE6] text-[#141414] overflow-hidden">
                  {/* Status Bar */}
                  <div className="px-4 pt-2.5 pb-1.5 flex items-center justify-between text-[9px] font-semibold">
                    <span>9:41</span>
                    <div className="w-14 h-3 rounded-full bg-[#141414]" />
                    <span>5G</span>
                  </div>
                  {/* Phone Nav */}
                  <div className="px-3.5 py-2 flex items-center justify-between border-b border-[#141414]/10">
                    <span className="font-wordmark text-[10px]">BUILDORA</span>
                    <span className="flex flex-col gap-1 w-3.5">
                      <span className="h-[1px] bg-[#141414]" />
                      <span className="h-[1px] bg-[#141414]" />
                    </span>
                  </div>
                  {/* Phone Hero */}
                  <div className="px-3.5 py-3 font-mono-label text-[7px] leading-relaxed tracking-[0.14em] uppercase">
                    <p>/ CRAFTING</p>
                    <p className="pl-2">INTELLIGENT APPS</p>
                    <p className="pl-2">BEYOND ORDINARY.</p>
                  </div>
                  <div className="relative h-28 bg-[#0D343E] overflow-hidden">
                    <img
                      src="/images/hero-sculpture.jpg"
                      alt="Mobile homepage preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3 bg-[#EFECE6]">
                    <Link
                      href="#work"
                      className="w-full flex items-center justify-between border border-[#141414]/20 px-2.5 py-2 font-mono-label text-[7px] tracking-[0.15em] uppercase hover:bg-[#141414] hover:text-white transition-colors"
                    >
                      <span>EXPLORE OUR WORK</span>
                      <ArrowRight className="w-2.5 h-2.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Phone 2 — Dark Mobile Navigation Drawer */}
            <Reveal variant="tilt-up" delayMs={280}>
              <div className="w-[185px] sm:w-[210px] rounded-[30px] bg-[#141414] p-2.5 shadow-2xl border border-[#2D2D2D] translate-y-4">
                <div className="relative rounded-[22px] bg-[#0E0F13] text-[#EFECE6] overflow-hidden min-h-[305px] flex flex-col justify-between">
                  <img
                    src="/images/mobile-menu-bg.jpg"
                    alt="Dark menu background"
                    className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
                  />
                  <div className="relative z-10 px-4 pt-2.5 pb-1.5 flex items-center justify-between text-[9px] text-white/80">
                    <span>9:41</span>
                    <div className="w-12 h-3 rounded-full bg-black" />
                    <span>•••</span>
                  </div>
                  <div className="relative z-10 px-4 py-2 flex items-center justify-between border-b border-white/15">
                    <span className="font-wordmark text-[10px]">BUILDORA</span>
                    <X className="w-3 h-3 text-white/80" />
                  </div>
                  <div className="relative z-10 px-4 py-4 space-y-2.5 font-mono-label text-[9px] tracking-[0.18em] uppercase">
                    {[
                      { label: "HOME", href: "#top" },
                      { label: "OVERVIEW", href: dashboardHref },
                      {
                        label: "AI BUILDER",
                        href: isAuthenticated ? "/dashboard/builder" : "/login",
                      },
                      {
                        label: "PROJECTS",
                        href: isAuthenticated ? "/dashboard/projects" : "/login",
                      },
                      {
                        label: "SECURITY",
                        href: isAuthenticated ? "/dashboard/security" : "/login",
                      },
                      {
                        label: "ACCOUNT",
                        href: isAuthenticated ? "/dashboard/account" : "/register",
                      },
                    ].map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        className="block hover:text-[#E5A9AA] transition-colors"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                  <div className="relative z-10 p-4 flex justify-end">
                    <FourPointStar className="w-4 h-4" color="#EFECE6" />
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Right Vertical Motif & Platform Links */}
          <div className="lg:col-span-3 flex flex-col items-start lg:items-end justify-between gap-8 h-full">
            <div className="flex flex-col items-start lg:items-end gap-5">
              <FourPointStar className="w-7 h-7" color="#141414" />
              <div className="w-px h-24 bg-[#141414]/20 hidden lg:block mr-3" />
              <Reveal variant="fade-rise" delayMs={200}>
                <div className="font-mono-label text-[11px] leading-relaxed tracking-[0.16em] uppercase text-[#141414]/85 lg:text-right">
                  <p>IDEAS</p>
                  <p>WEBSITES</p>
                  <p>EXPERIENCES</p>
                  <p>FOR A BOLDER</p>
                  <p>TOMORROW.</p>
                  <span className="block w-8 h-px bg-[#141414]/40 mt-3 lg:ml-auto" />
                </div>
              </Reveal>
            </div>

            <div className="flex items-center gap-4 text-[#141414]/75">
              <Link
                href={dashboardHref}
                aria-label="Open Dashboard"
                className="hover:text-[#6F0D10] transition-colors"
                title="Dashboard"
              >
                <Sparkles className="w-4 h-4" />
              </Link>
              <Link
                href={isAuthenticated ? "/dashboard/security" : "/login"}
                aria-label="Security Center"
                className="hover:text-[#6F0D10] transition-colors"
                title="Security Center"
              >
                <ShieldCheck className="w-4 h-4" />
              </Link>
              <Link
                href={isAuthenticated ? "/dashboard/integrations" : "/login"}
                aria-label="GitHub and Cloud Integrations"
                className="hover:text-[#6F0D10] transition-colors"
                title="Integrations"
              >
                <Github className="w-4 h-4" />
              </Link>
              <Link
                href="/api/health"
                aria-label="System Health API"
                className="hover:text-[#6F0D10] transition-colors"
                title="System Health"
              >
                <Globe className="w-4 h-4" />
              </Link>
              <Link
                href={isAuthenticated ? "/dashboard/settings" : "/register"}
                aria-label="Documentation and Settings"
                className="hover:text-[#6F0D10] transition-colors"
                title="Docs & Setup"
              >
                <BookOpen className="w-4 h-4" />
              </Link>
              <Link
                href={dashboardHref}
                aria-label="Launch Studio"
                className="hover:text-[#6F0D10] transition-colors"
                title="Launch Studio"
              >
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* FLOATING 20-PAGE SECTION NAVIGATOR */}
      <div
        className="fixed bottom-4 right-4 z-30 hidden sm:flex items-center gap-1.5 bg-[#141414]/90 backdrop-blur-md text-[#EFECE6] border border-white/20 px-3 py-1.5 font-mono-label text-[10px] tracking-[0.16em] shadow-xl"
        aria-label="Page section indicator"
      >
        <button
          type="button"
          onClick={() => jumpToPage(Number(activePage) - 1)}
          className="hover:text-[#E5A9AA] cursor-pointer p-0.5"
          title="Previous section"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <span>
          PAGE {activePage} / 20
        </span>
        <button
          type="button"
          onClick={() => jumpToPage(Number(activePage) + 1)}
          className="hover:text-[#E5A9AA] cursor-pointer p-0.5"
          title="Next section"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
