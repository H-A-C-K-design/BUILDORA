import { wrapBuildoraFiles, type WebsiteSpec } from "./prompt_templates.ts";

const REVEAL_STANDARD = `import React, { useEffect, useRef, useState } from "react";

type RevealVariant = "fade-up" | "slide-left" | "slide-right" | "zoom-in";

export function Reveal({
  children,
  variant = "fade-up",
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  variant?: RevealVariant;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hiddenClass =
    variant === "slide-left"
      ? "opacity-0 -translate-x-8"
      : variant === "slide-right"
      ? "opacity-0 translate-x-8"
      : variant === "zoom-in"
      ? "opacity-0 scale-95"
      : "opacity-0 translate-y-6";

  return (
    <div
      ref={ref}
      style={{ transitionDelay: \`\${delay}ms\` }}
      className={\`transition-all duration-700 ease-out \${
        visible ? "opacity-100 translate-x-0 translate-y-0 scale-100" : hiddenClass
      } \${className}\`}
    >
      {children}
    </div>
  );
}`;

const REVEAL_EDITORIAL = `import React, { useEffect, useRef, useState } from "react";

export function Reveal({
  children,
  type = "fade-up",
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  type?: "fade-up" | "slide-left" | "slide-right" | "zoom-in";
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const hidden =
    type === "slide-left"
      ? "opacity-0 -translate-x-10"
      : type === "slide-right"
      ? "opacity-0 translate-x-10"
      : type === "zoom-in"
      ? "opacity-0 scale-95"
      : "opacity-0 translate-y-8";

  return (
    <div
      ref={ref}
      style={{ transitionDelay: \`\${delay}ms\` }}
      className={\`transition-all duration-700 ease-out \${shown ? "opacity-100 translate-x-0 translate-y-0 scale-100" : hidden} \${className}\`}
    >
      {children}
    </div>
  );
}`;

export const MODULAR_REVEAL_EXAMPLES: WebsiteSpec[] = [
  {
    id: "mod-aurora-agency-full",
    taskType: "initial_site",
    projectName: "Aurora Digital Studio",
    applicationType: "Portfolio",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a detailed agency portfolio website with reusable Navbar, Reveal animations (fade-up, slide-left, slide-right, zoom-in), metrics band, selected works, contact form, and Footer.",
    planSummary: "Build a detailed multi-section editorial website with modular Navbar, Reveal, and Footer components.",
    assistantResponse: wrapBuildoraFiles(
      "Built the detailed Aurora Digital Studio website across `src/App.tsx`, `src/components/Reveal.tsx`, `src/components/Navbar.tsx`, and `src/components/Footer.tsx` with IntersectionObserver scroll-reveal animations.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { ArrowRight, Sparkles, CheckCircle2, Layers } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

const WORKS = [
  { num: "01", title: "Kinetix AI Cloud", tag: "SaaS Platform", metric: "+340% Conversion" },
  { num: "02", title: "Monolith Fintech", tag: "Brand System", metric: "42 Global Markets" },
  { num: "03", title: "Veritas Security", tag: "Cybersecurity UI", metric: "Zero-Trust SOC" },
];

export default function App() {
  const [selectedWork, setSelectedWork] = useState(WORKS[0]);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const submitInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] font-sans">
      <Navbar />

      <section className="max-w-6xl mx-auto px-6 pt-14 pb-12">
        <Reveal type="fade-up">
          <p className="font-mono text-xs tracking-widest uppercase text-[#6F0D10] mb-3">/ CRAFTING DIGITAL EXPERIENCES BEYOND ORDINARY</p>
          <h1 className="text-5xl md:text-8xl font-bold uppercase tracking-tight leading-none">
            AURORA <Sparkles className="inline w-8 h-8 text-[#6F0D10]" />
          </h1>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <Reveal type="slide-left" delay={100} className="lg:col-span-8 bg-[#0B3942] text-[#EFECE6] p-8 md:p-12 flex flex-col justify-between">
            <span className="font-mono text-xs uppercase tracking-widest text-white/70">Design · Full-Stack AI · Motion</span>
            <div className="my-8">
              <h2 className="text-3xl md:text-4xl font-bold uppercase leading-tight">Bold identities and production software built to stand out.</h2>
            </div>
            <a href="#contact" className="w-fit px-6 py-3 bg-[#EFECE6] text-[#141414] text-xs font-mono uppercase tracking-widest inline-flex items-center gap-2 hover:bg-[#6F0D10] hover:text-white transition">
              Explore Our Work <ArrowRight className="w-4 h-4" />
            </a>
          </Reveal>

          <Reveal type="slide-right" delay={180} className="lg:col-span-4 bg-white border border-black/15 p-8 flex flex-col justify-between">
            <Layers className="w-6 h-6 text-[#6F0D10]" />
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-stone-500 mb-2">Studio Approach</p>
              <p className="text-sm leading-relaxed text-stone-700">We combine editorial typography, modular React systems, and purposeful reveal choreography.</p>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="metrics" className="bg-[#6F0D10] text-[#EFECE6] py-12 px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { num: "50+", label: "Global Brands" },
            { num: "150+", label: "Websites Launched" },
            { num: "25+", label: "Countries Reached" },
          ].map((stat, idx) => (
            <Reveal key={stat.label} type="zoom-in" delay={idx * 90} className="border-l border-white/25 pl-5">
              <p className="text-4xl md:text-5xl font-bold">{stat.num}</p>
              <p className="text-xs font-mono uppercase tracking-widest opacity-80 mt-1">{stat.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="work" className="max-w-6xl mx-auto px-6 py-16">
        <Reveal type="fade-up">
          <p className="font-mono text-xs uppercase tracking-widest text-[#6F0D10] mb-2">/ SELECTED WORK</p>
          <h2 className="text-3xl md:text-4xl font-bold uppercase mb-8">Case Studies</h2>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-5 divide-y divide-black/15 border-y border-black/15">
            {WORKS.map((w) => (
              <button key={w.num} onClick={() => setSelectedWork(w)} className={\`w-full py-5 px-4 text-left flex items-center justify-between transition \${selectedWork.num === w.num ? "bg-[#141414] text-[#EFECE6]" : "hover:bg-black/5"}\`}>
                <div>
                  <span className="font-mono text-xs opacity-60">{w.num} · {w.tag}</span>
                  <p className="text-lg font-bold uppercase">{w.title}</p>
                </div>
                <ArrowRight className="w-4 h-4" />
              </button>
            ))}
          </div>
          <Reveal type="zoom-in" className="md:col-span-7 bg-[#0B3942] text-[#EFECE6] p-8 flex flex-col justify-between min-h-[240px]">
            <span className="font-mono text-xs uppercase tracking-widest text-amber-300">{selectedWork.metric}</span>
            <div>
              <h3 className="text-3xl font-bold uppercase">{selectedWork.title}</h3>
              <p className="text-sm text-white/80 mt-2">Complete component system, database integration, and responsive scroll motion.</p>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="contact" className="max-w-6xl mx-auto px-6 pb-16">
        <Reveal type="fade-up" className="bg-white border border-black/15 p-8 md:p-10 flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl font-bold uppercase">Start Your Project</h2>
            <p className="text-sm text-stone-600 mt-1">Send your email for an architecture walkthrough within 24 hours.</p>
          </div>
          {sent ? (
            <span className="text-sm text-emerald-700 font-semibold inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Inquiry received for {email}</span>
          ) : (
            <form onSubmit={submitInquiry} className="flex flex-wrap gap-3">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="founder@company.com" className="border border-black/20 px-4 py-2.5 text-sm min-w-[240px]" />
              <button type="submit" className="px-6 py-2.5 bg-[#6F0D10] text-white text-xs font-mono uppercase tracking-widest">Book Intro</button>
            </form>
          )}
        </Reveal>
      </section>

      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_EDITORIAL },
        {
          path: "src/components/Navbar.tsx",
          content: `import React, { useState } from "react";
import { Menu, X } from "lucide-react";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const links = [
    { label: "Metrics", href: "#metrics" },
    { label: "Selected Work", href: "#work" },
    { label: "Contact", href: "#contact" },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#EFECE6]/90 backdrop-blur border-b border-black/15">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <span className="font-bold tracking-widest uppercase text-lg">AURORA</span>
        <nav className="hidden md:flex items-center gap-6 text-xs font-mono uppercase tracking-wider">
          {links.map((l) => (
            <a key={l.label} href={l.href} className="hover:text-[#6F0D10] transition">{l.label}</a>
          ))}
        </nav>
        <button onClick={() => setOpen((v) => !v)} className="md:hidden p-2 border border-black/15" aria-label="Toggle Menu">
          {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden px-6 pb-4 flex flex-col gap-2 border-t border-black/10 pt-3">
          {links.map((l) => (
            <a key={l.label} href={l.href} onClick={() => setOpen(false)} className="text-xs font-mono uppercase py-1">{l.label}</a>
          ))}
        </div>
      )}
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-black/15 py-8 px-6 text-xs font-mono uppercase tracking-wider text-stone-600">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
        <span>AURORA DIGITAL STUDIO · EST. 2025</span>
        <span>DESIGN · ENGINEERING · MOTION</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "mod-saas-telemetry-full",
    taskType: "initial_site",
    projectName: "TelemetryPro SaaS",
    applicationType: "SaaS Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Build a detailed SaaS API analytics and monitoring website with reusable Navbar, Reveal animations, live period filters, BarChart2 analytics cards, FAQ accordion, and Footer.",
    planSummary: "Create a full-stack SaaS analytics website using modular Navbar, Reveal, and Footer components with verified lucide-react icons.",
    assistantResponse: wrapBuildoraFiles(
      "Built the TelemetryPro SaaS analytics platform with modular `Navbar`, `Reveal`, and `Footer` components plus verified `BarChart2` metrics and interactive period filtering in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { BarChart2, Database, Clock, Activity, ArrowUpRight, Shield, CheckCircle2, ChevronRight } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

const PERIOD_DATA: Record<string, { requests: string; latency: string; uptime: string }> = {
  "24h": { requests: "1.42M", latency: "24 ms", uptime: "99.99%" },
  "7d": { requests: "9.84M", latency: "26 ms", uptime: "99.98%" },
  "30d": { requests: "42.1M", latency: "25 ms", uptime: "99.97%" },
};

const ENDPOINTS = [
  { route: "/v1/chat/completions", p95: "184 ms", rpm: "4,210", status: "Healthy" },
  { route: "/v1/projects/bundle", p95: "62 ms", rpm: "1,850", status: "Healthy" },
  { route: "/v1/auth/session", p95: "18 ms", rpm: "6,400", status: "Healthy" },
];

export default function App() {
  const [period, setPeriod] = useState("24h");
  const [annual, setAnnual] = useState(true);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const stats = PERIOD_DATA[period];

  return (
    <div className="min-h-screen bg-[#080C14] text-slate-100 font-sans">
      <Navbar />

      <main className="max-w-6xl mx-auto px-6 py-12 space-y-16">
        <Reveal variant="fade-up">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-emerald-400 mb-2">
                <Activity className="w-3.5 h-3.5" /> Real-Time Observability
              </span>
              <h1 className="text-4xl md:text-6xl font-bold tracking-tight">API Telemetry Without Blind Spots.</h1>
              <p className="text-slate-400 mt-3 max-w-2xl">Monitor request volume, p95 latency, and model execution traces across every edge region.</p>
            </div>
            <div className="flex gap-2 bg-slate-900 p-1 rounded-xl border border-white/10">
              {Object.keys(PERIOD_DATA).map((p) => (
                <button key={p} onClick={() => setPeriod(p)} className={\`px-3.5 py-1.5 rounded-lg text-xs font-mono \${period === p ? "bg-emerald-500 text-slate-950 font-bold" : "text-slate-400 hover:text-white"}\`}>{p}</button>
              ))}
            </div>
          </div>
        </Reveal>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { label: "Total Requests", value: stats.requests, icon: Database, color: "text-sky-400" },
            { label: "Median Latency", value: stats.latency, icon: Clock, color: "text-emerald-400" },
            { label: "Global SLA", value: stats.uptime, icon: BarChart2, color: "text-amber-400" },
          ].map((card, i) => {
            const Icon = card.icon;
            return (
              <Reveal key={card.label} variant="zoom-in" delay={i * 90} className="p-6 rounded-2xl bg-slate-900/75 border border-white/10 hover:border-emerald-400/40 transition">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
                  <span>{card.label}</span>
                  <Icon className={\`w-4 h-4 \${card.color}\`} />
                </div>
                <p className="text-3xl font-bold font-mono">{card.value}</p>
                <span className="text-xs text-emerald-400 mt-2 inline-flex items-center gap-1">Live stream active <ArrowUpRight className="w-3 h-3" /></span>
              </Reveal>
            );
          })}
        </section>

        <section id="endpoints" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Reveal variant="slide-left" className="lg:col-span-7 bg-slate-900/60 border border-white/10 rounded-2xl p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Shield className="w-4 h-4 text-emerald-400" /> Monitored Routes</h2>
            <div className="divide-y divide-white/10">
              {ENDPOINTS.map((ep) => (
                <div key={ep.route} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-sm text-sky-300">{ep.route}</span>
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <span className="text-slate-400">{ep.rpm} rpm</span>
                    <span>{ep.p95}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">{ep.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal variant="slide-right" className="lg:col-span-5 bg-slate-900/60 border border-white/10 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Team Plans</h2>
              <button onClick={() => setAnnual(!annual)} className="text-xs font-mono px-3 py-1 rounded-lg bg-slate-800 border border-white/10">
                {annual ? "Annual (-20%)" : "Monthly"}
              </button>
            </div>
            <p className="text-4xl font-bold font-mono mb-4">\${annual ? 39 : 49}<span className="text-xs font-normal text-slate-400">/month</span></p>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> 50M monthly spans included</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Webhook alert triggers</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> SOC2 retention logs</li>
            </ul>
          </Reveal>
        </section>

        <section id="faq" className="space-y-3">
          <Reveal variant="fade-up">
            <h2 className="text-2xl font-bold mb-4">Frequently Asked Questions</h2>
          </Reveal>
          {[
            { q: "How fast does ingestion start?", a: "Point your SDK key and traces appear in under 2 seconds." },
            { q: "Does TelemetryPro work with local LLMs?", a: "Yes, every OpenAI-compatible local or cloud endpoint is supported." },
          ].map((item, idx) => (
            <div key={item.q} className="rounded-xl bg-slate-900/60 border border-white/10">
              <button onClick={() => setFaqOpen(faqOpen === idx ? null : idx)} className="w-full p-4 text-left flex items-center justify-between font-medium text-sm">
                <span>{item.q}</span>
                <ChevronRight className={\`w-4 h-4 transition-transform \${faqOpen === idx ? "rotate-90" : ""}\`} />
              </button>
              {faqOpen === idx && <p className="px-4 pb-4 text-sm text-slate-400">{item.a}</p>}
            </div>
          ))}
        </section>
      </main>

      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_STANDARD },
        {
          path: "src/components/Navbar.tsx",
          content: `import React, { useState } from "react";
import { Activity, Menu, X } from "lucide-react";

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur border-b border-white/10">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5 font-bold">
          <Activity className="w-5 h-5 text-emerald-400" />
          <span>TelemetryPro</span>
        </div>
        <nav className="hidden md:flex items-center gap-6 text-xs text-slate-300 uppercase tracking-wider">
          <a href="#endpoints" className="hover:text-white">Routes</a>
          <a href="#faq" className="hover:text-white">FAQ</a>
        </nav>
        <button onClick={() => setOpen((v) => !v)} className="md:hidden p-2 rounded-lg border border-white/10">
          {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden px-6 pb-4 flex flex-col gap-2 text-xs text-slate-300 uppercase">
          <a href="#endpoints" onClick={() => setOpen(false)}>Routes</a>
          <a href="#faq" onClick={() => setOpen(false)}>FAQ</a>
        </div>
      )}
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-white/10 py-8 px-6 text-xs text-slate-500">
      <div className="max-w-6xl mx-auto flex flex-wrap justify-between gap-4">
        <span>TelemetryPro Inc. · Edge Observability</span>
        <span>99.99% SLA Verified</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "mod-ecommerce-3d-audio",
    taskType: "initial_site",
    projectName: "AeroSound Store",
    applicationType: "E-commerce",
    framework: "Next.js (TypeScript)",
    databasePreference: "Cloud Firestore",
    authRequired: true,
    userRequest: "Create a detailed headphone shopping website with 3D metallic showcase hero, Navbar with live cart count, scroll Reveal animations, color variant selector, shopping cart drawer, and Footer.",
    planSummary: "Build a responsive headphone storefront with modular Navbar, Reveal, Footer, and live shopping bag drawer.",
    assistantResponse: wrapBuildoraFiles(
      "Built the AeroSound Storefront across `src/App.tsx`, `src/components/Reveal.tsx`, `src/components/Navbar.tsx`, and `src/components/Footer.tsx` featuring scroll-reveal choreography, color variant switching, and an interactive cart drawer.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { ShoppingBag, Star, Plus, Minus, X, ArrowRight, CheckCircle2, Zap } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

const MODELS = [
  { id: 1, name: "AeroSound Studio Pro", edition: "Spatial ANC", price: 349, rating: "4.9", finish: "Titanium Silver" },
  { id: 2, name: "AeroSound Carbon Air", edition: "Lightweight", price: 249, rating: "4.8", finish: "Obsidian Matte" },
  { id: 3, name: "AeroSound Reference DAC", edition: "Lossless USB-C", price: 429, rating: "5.0", finish: "Brushed Gold" },
];

export default function App() {
  const [finish, setFinish] = useState("Titanium Silver");
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<Array<{ id: number; name: string; price: number; qty: number }>>([
    { id: 1, name: "AeroSound Studio Pro", price: 349, qty: 1 },
  ]);
  const [checkedOut, setCheckedOut] = useState(false);

  const addItem = (item: (typeof MODELS)[number]) => {
    setCheckedOut(false);
    setCart((prev) => {
      const found = prev.find((i) => i.id === item.id);
      return found ? prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i)) : [...prev, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
    setCartOpen(true);
  };

  const adjustQty = (id: number, delta: number) => {
    setCart((prev) => prev.map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0));
  };

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  return (
    <div className="min-h-screen bg-[#0B0D12] text-zinc-100 font-sans">
      <Navbar cartCount={cart.reduce((s, i) => s + i.qty, 0)} onOpenCart={() => setCartOpen(true)} />

      <main className="max-w-6xl mx-auto px-6 py-12 space-y-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <Reveal variant="slide-left" className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-sky-400">
              <Zap className="w-3.5 h-3.5" /> 48-Hour Spatial Acoustics
            </span>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-tight">Precision Audio Sculpted in Metal.</h1>
            <p className="text-zinc-400 text-sm leading-relaxed">Custom 45mm planar drivers, adaptive noise cancellation, and studio-grade DAC clarity.</p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {["Titanium Silver", "Obsidian Matte", "Brushed Gold"].map((f) => (
                <button key={f} onClick={() => setFinish(f)} className={\`px-3.5 py-2 rounded-xl text-xs font-medium border transition \${finish === f ? "border-sky-400 bg-sky-500/15 text-sky-300" : "border-white/15 text-zinc-400"}\`}>{f}</button>
              ))}
            </div>
            <button onClick={() => addItem(MODELS[0])} className="px-6 py-3 rounded-xl bg-sky-400 text-slate-950 font-bold text-xs uppercase tracking-widest inline-flex items-center gap-2 hover:bg-sky-300">
              Shop {finish} <ArrowRight className="w-4 h-4" />
            </button>
          </Reveal>

          <Reveal variant="zoom-in" delay={120} className="lg:col-span-6">
            <div className="h-80 rounded-3xl border border-white/15 bg-gradient-to-br from-slate-800 via-zinc-900 to-black flex flex-col items-center justify-center p-8 shadow-2xl">
              <div className="w-36 h-36 rounded-full border-4 border-sky-400/50 bg-gradient-to-tr from-zinc-700 to-zinc-300/20 flex items-center justify-center shadow-inner mb-4">
                <ShoppingBag className="w-12 h-12 text-sky-300" />
              </div>
              <p className="font-mono text-xs uppercase tracking-widest text-zinc-400">3D Acoustic Chamber · {finish}</p>
            </div>
          </Reveal>
        </section>

        <section id="catalog">
          <Reveal variant="fade-up">
            <h2 className="text-2xl font-bold mb-6">Lineup</h2>
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {MODELS.map((item, i) => (
              <Reveal key={item.id} variant="fade-up" delay={i * 90} className="p-6 rounded-2xl bg-zinc-900/70 border border-white/10 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
                    <span>{item.edition}</span>
                    <span className="inline-flex items-center gap-1 text-amber-400"><Star className="w-3.5 h-3.5 fill-amber-400" /> {item.rating}</span>
                  </div>
                  <h3 className="font-bold text-lg">{item.name}</h3>
                  <p className="text-xs text-zinc-400 mt-1">{item.finish}</p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
                  <span className="font-mono font-bold text-lg">\${item.price}</span>
                  <button onClick={() => addItem(item)} className="px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-sky-300 transition">Add to Bag</button>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      </main>

      {cartOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex justify-end">
          <div className="w-full max-w-md bg-zinc-950 border-l border-white/15 h-full p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
                <h3 className="font-bold uppercase tracking-wider text-sm">Your Bag</h3>
                <button onClick={() => setCartOpen(false)}><X className="w-5 h-5" /></button>
              </div>
              <div className="space-y-4">
                {cart.map((c) => (
                  <div key={c.id} className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-zinc-400">\${c.price}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => adjustQty(c.id, -1)} className="p-1 border border-white/15 rounded"><Minus className="w-3 h-3" /></button>
                      <span className="text-xs font-mono w-5 text-center">{c.qty}</span>
                      <button onClick={() => adjustQty(c.id, 1)} className="p-1 border border-white/15 rounded"><Plus className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-white/10 pt-4 space-y-3">
              <div className="flex justify-between font-bold"><span>Total</span><span>\${subtotal}</span></div>
              {checkedOut ? (
                <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-300 text-xs inline-flex items-center gap-2 w-full justify-center">
                  <CheckCircle2 className="w-4 h-4" /> Order Confirmed!
                </div>
              ) : (
                <button onClick={() => setCheckedOut(true)} className="w-full py-3 rounded-xl bg-sky-400 text-black font-bold text-xs uppercase tracking-widest">Checkout Now</button>
              )}
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_STANDARD },
        {
          path: "src/components/Navbar.tsx",
          content: `import React from "react";
import { ShoppingBag, Zap } from "lucide-react";

export function Navbar({ cartCount, onOpenCart }: { cartCount: number; onOpenCart: () => void }) {
  return (
    <header className="sticky top-0 z-40 bg-[#0B0D12]/90 backdrop-blur border-b border-white/10">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold tracking-wider uppercase">
          <Zap className="w-4 h-4 text-sky-400" /> AeroSound
        </div>
        <button onClick={onOpenCart} className="px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold inline-flex items-center gap-2 hover:bg-white/15">
          <ShoppingBag className="w-4 h-4 text-sky-400" /> Bag ({cartCount})
        </button>
      </div>
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-white/10 py-8 px-6 text-xs text-zinc-500">
      <div className="max-w-6xl mx-auto flex flex-wrap justify-between gap-4">
        <span>AeroSound Audio Hardware</span>
        <span>2-Year Studio Warranty</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "mod-paystore-commerce",
    taskType: "initial_site",
    projectName: "PayStore Merchant Hub",
    applicationType: "E-commerce",
    framework: "Next.js (TypeScript)",
    databasePreference: "Cloud Firestore",
    authRequired: true,
    userRequest: "Create a shop payment web app to receive and send payments, manage storefront items, and inspect transaction ledger with Navbar, Reveal animations, and Footer.",
    planSummary: "Build a merchant storefront with receive/send payment modals, product cart, scroll reveal, and footer.",
    assistantResponse: wrapBuildoraFiles(
      "Built the PayStore Merchant Hub across `src/App.tsx`, `src/components/Reveal.tsx`, `src/components/Navbar.tsx`, and `src/components/Footer.tsx` supporting storefront checkout, incoming payment requests, and outgoing payouts.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { CreditCard, ArrowUpRight, Plus, CheckCircle2, ShoppingBag, TrendingUp } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

interface TxItem { id: string; party: string; kind: "receive" | "send"; amount: number; status: string }

const INITIAL_TX: TxItem[] = [
  { id: "TX-901", party: "Aarav Studio Order", kind: "receive", amount: 280, status: "Settled" },
  { id: "TX-902", party: "Supplier Payout #14", kind: "send", amount: 95, status: "Completed" },
];

export default function App() {
  const [balance, setBalance] = useState(4820);
  const [txs, setTxs] = useState<TxItem[]>(INITIAL_TX);
  const [mode, setMode] = useState<"receive" | "send">("receive");
  const [party, setParty] = useState("");
  const [amount, setAmount] = useState("");

  const submitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!party.trim() || !Number.isFinite(num) || num <= 0) return;
    setBalance((prev) => (mode === "receive" ? prev + num : Math.max(0, prev - num)));
    setTxs((prev) => [
      { id: \`TX-\${903 + prev.length}\`, party: party.trim(), kind: mode, amount: num, status: mode === "receive" ? "Settled" : "Sent" },
      ...prev,
    ]);
    setParty("");
    setAmount("");
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-slate-900 font-sans">
      <Navbar balance={balance} />

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-10">
        <Reveal variant="fade-up" className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-6 rounded-2xl bg-slate-950 text-white">
            <span className="text-xs font-mono uppercase text-emerald-400">Available Store Balance</span>
            <p className="text-3xl font-bold font-mono mt-2">\${balance.toLocaleString()}</p>
            <span className="text-xs text-slate-400 mt-2 inline-flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Instant ledger updates</span>
          </div>
          <div className="p-6 rounded-2xl bg-white border border-slate-200">
            <span className="text-xs font-mono uppercase text-slate-500">Payments Received</span>
            <p className="text-3xl font-bold font-mono mt-2">{txs.filter((t) => t.kind === "receive").length}</p>
            <span className="text-xs text-emerald-700 mt-2 inline-flex items-center gap-1"><ShoppingBag className="w-3.5 h-3.5" /> Storefront Orders</span>
          </div>
          <div className="p-6 rounded-2xl bg-white border border-slate-200">
            <span className="text-xs font-mono uppercase text-slate-500">Payouts Sent</span>
            <p className="text-3xl font-bold font-mono mt-2">{txs.filter((t) => t.kind === "send").length}</p>
            <span className="text-xs text-slate-500 mt-2 inline-flex items-center gap-1"><CreditCard className="w-3.5 h-3.5" /> Vendor Transfers</span>
          </div>
        </Reveal>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Reveal variant="slide-left" className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex gap-2 mb-5">
              <button onClick={() => setMode("receive")} className={\`flex-1 py-2 rounded-xl text-xs font-bold uppercase \${mode === "receive" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"}\`}>Receive Payment</button>
              <button onClick={() => setMode("send")} className={\`flex-1 py-2 rounded-xl text-xs font-bold uppercase \${mode === "send" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}\`}>Send Payment</button>
            </div>
            <form onSubmit={submitPayment} className="space-y-3">
              <input value={party} onChange={(e) => setParty(e.target.value)} placeholder={mode === "receive" ? "Customer or order note" : "Vendor or recipient"} className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm" />
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (USD)" className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm" />
              <button type="submit" className="w-full py-3 rounded-xl bg-slate-950 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2">
                <Plus className="w-4 h-4" /> {mode === "receive" ? "Record Incoming Payment" : "Send Outgoing Payment"}
              </button>
            </form>
          </Reveal>

          <Reveal variant="slide-right" className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="font-bold text-base mb-4">Transaction Ledger</h2>
            <div className="divide-y divide-slate-100">
              {txs.map((tx) => (
                <div key={tx.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-sm">{tx.party}</p>
                    <span className="text-xs font-mono text-slate-400">{tx.id} · {tx.status}</span>
                  </div>
                  <span className={\`font-mono font-bold inline-flex items-center gap-1 \${tx.kind === "receive" ? "text-emerald-600" : "text-rose-600"}\`}>
                    {tx.kind === "receive" ? "+" : "-"}\${tx.amount}
                    {tx.kind === "receive" ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                  </span>
                </div>
              ))}
            </div>
          </Reveal>
        </section>
      </main>

      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_STANDARD },
        {
          path: "src/components/Navbar.tsx",
          content: `import React from "react";
import { ShoppingBag } from "lucide-react";

export function Navbar({ balance }: { balance: number }) {
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold">
          <ShoppingBag className="w-5 h-5 text-emerald-600" />
          <span>PayStore Merchant</span>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-mono text-emerald-800">
          Live Balance: \${balance.toLocaleString()}
        </span>
      </div>
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 py-8 px-6 text-xs text-slate-500">
      <div className="max-w-5xl mx-auto flex flex-wrap justify-between gap-4">
        <span>PayStore Commerce &amp; Settlement Engine</span>
        <span>Encrypted Payment Ledger</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "mod-cyber-soc-full",
    taskType: "initial_site",
    projectName: "Vanguard SOC Platform",
    applicationType: "Cybersecurity Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create a complete cybersecurity platform with login screen, user role manager, threat telemetry cards, scroll Reveal animations, Navbar, and Footer.",
    planSummary: "Build a detailed zero-trust cybersecurity app with modular Navbar, Reveal, Footer, login gate, and live mitigation queue.",
    assistantResponse: wrapBuildoraFiles(
      "Built the Vanguard SOC cybersecurity platform using modular `Navbar`, `Reveal`, and `Footer` components with an interactive authentication gate and live threat queue in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Shield, Lock, AlertTriangle, CheckCircle2, Users, Activity } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

const INCIDENTS = [
  { id: "SOC-301", target: "Auth Gateway", level: "Critical", mitigated: false, summary: "Elevated token replay spike from external subnet" },
  { id: "SOC-302", target: "Postgres Primary", level: "High", mitigated: true, summary: "Blocked unparameterized query probe on audit log" },
  { id: "SOC-303", target: "Edge Webhook", level: "Medium", mitigated: false, summary: "HMAC signature mismatch rate exceeded 15/min" },
];

export default function App() {
  const [authed, setAuthed] = useState(true);
  const [operatorEmail, setOperatorEmail] = useState("secops@vanguard.io");
  const [alerts, setAlerts] = useState(INCIDENTS);
  const [filter, setFilter] = useState("All");

  const toggleAlert = (id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, mitigated: !a.mitigated } : a)));
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-[#090F16] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#111923] border border-cyan-500/25 rounded-2xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <Shield className="w-7 h-7 text-cyan-400" />
            <h1 className="text-xl font-bold">Vanguard Zero-Trust Login</h1>
          </div>
          <input value={operatorEmail} onChange={(e) => setOperatorEmail(e.target.value)} className="w-full bg-[#090F16] border border-white/15 rounded-xl px-4 py-2.5 text-sm mb-4" />
          <button onClick={() => setAuthed(true)} className="w-full py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2">
            <Lock className="w-4 h-4" /> Authenticate Session
          </button>
        </div>
      </div>
    );
  }

  const visible = alerts.filter((a) => filter === "All" || a.level === filter);

  return (
    <div className="min-h-screen bg-[#090F16] text-slate-100 font-sans">
      <Navbar operator={operatorEmail} onLock={() => setAuthed(false)} />

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-10">
        <Reveal variant="fade-up" className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-6 rounded-2xl bg-[#111923] border border-white/10">
            <div className="flex justify-between text-xs text-slate-400 mb-2"><span>Open Threats</span><AlertTriangle className="w-4 h-4 text-amber-400" /></div>
            <p className="text-3xl font-bold">{alerts.filter((a) => !a.mitigated).length}</p>
          </div>
          <div className="p-6 rounded-2xl bg-[#111923] border border-white/10">
            <div className="flex justify-between text-xs text-slate-400 mb-2"><span>Mitigated</span><CheckCircle2 className="w-4 h-4 text-emerald-400" /></div>
            <p className="text-3xl font-bold">{alerts.filter((a) => a.mitigated).length}</p>
          </div>
          <div className="p-6 rounded-2xl bg-[#111923] border border-white/10">
            <div className="flex justify-between text-xs text-slate-400 mb-2"><span>Operators Verified</span><Users className="w-4 h-4 text-cyan-400" /></div>
            <p className="text-3xl font-bold">14</p>
          </div>
        </Reveal>

        <Reveal variant="zoom-in" className="bg-[#111923] border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
            <span className="font-semibold text-sm inline-flex items-center gap-2"><Activity className="w-4 h-4 text-cyan-400" /> Threat Telemetry</span>
            <div className="flex gap-2">
              {["All", "Critical", "High", "Medium"].map((lvl) => (
                <button key={lvl} onClick={() => setFilter(lvl)} className={\`px-3 py-1 rounded-lg text-xs \${filter === lvl ? "bg-cyan-400 text-slate-950 font-bold" : "bg-white/5 text-slate-300"}\`}>{lvl}</button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-white/10">
            {visible.map((item) => (
              <div key={item.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-cyan-300">{item.id}</span>
                    <span className="font-semibold">{item.target}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">{item.level}</span>
                  </div>
                  <p className="text-sm text-slate-400 mt-1">{item.summary}</p>
                </div>
                <button onClick={() => toggleAlert(item.id)} className={\`px-4 py-2 rounded-xl text-xs font-semibold \${item.mitigated ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/30" : "bg-cyan-400 text-slate-950"}\`}>
                  {item.mitigated ? "Mitigated" : "Mitigate"}
                </button>
              </div>
            ))}
          </div>
        </Reveal>
      </main>

      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_STANDARD },
        {
          path: "src/components/Navbar.tsx",
          content: `import React from "react";
import { Shield, Lock } from "lucide-react";

export function Navbar({ operator, onLock }: { operator: string; onLock: () => void }) {
  return (
    <header className="sticky top-0 z-40 bg-[#090F16]/90 backdrop-blur border-b border-white/10">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5 font-bold">
          <Shield className="w-5 h-5 text-cyan-400" />
          <span>Vanguard SOC</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-xs font-mono text-slate-400">{operator}</span>
          <button onClick={onLock} className="px-3.5 py-1.5 rounded-xl border border-white/15 text-xs inline-flex items-center gap-1.5 hover:bg-white/5">
            <Lock className="w-3.5 h-3.5 text-cyan-400" /> Lock
          </button>
        </div>
      </div>
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-white/10 py-8 px-6 text-xs text-slate-500">
      <div className="max-w-6xl mx-auto flex flex-wrap justify-between gap-4">
        <span>Vanguard Zero-Trust Operations</span>
        <span>TLS 1.3 · Encrypted Secrets Guardrail</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "mod-habitforge-tracker",
    taskType: "initial_site",
    projectName: "HabitForge Studio",
    applicationType: "Custom Application",
    framework: "Next.js (TypeScript)",
    databasePreference: "Cloud Firestore",
    authRequired: true,
    userRequest: "Build a detailed daily habit tracker dashboard with streak counters, completion toggle buttons, adding new habits, scroll Reveal animations, Navbar, and Footer.",
    planSummary: "Create a modular habit tracking dashboard with Navbar, Reveal, Footer, streak math, and interactive filtering.",
    assistantResponse: wrapBuildoraFiles(
      "Built the HabitForge Studio daily habit dashboard across `src/App.tsx`, `src/components/Reveal.tsx`, `src/components/Navbar.tsx`, and `src/components/Footer.tsx` with streak updates, habit creation, and scroll-reveal cards.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { CheckCircle2, Flame, Plus, Calendar, Award } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

interface Habit { id: number; title: string; streak: number; completed: boolean; category: string }

const INITIAL: Habit[] = [
  { id: 1, title: "Deep Coding Block (90m)", streak: 14, completed: true, category: "Focus" },
  { id: 2, title: "Strength & Mobility", streak: 9, completed: false, category: "Health" },
  { id: 3, title: "Zero-Inbox Review", streak: 6, completed: true, category: "Focus" },
];

export default function App() {
  const [habits, setHabits] = useState<Habit[]>(INITIAL);
  const [filter, setFilter] = useState("All");
  const [newTitle, setNewTitle] = useState("");

  const toggleHabit = (id: number) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === id
          ? { ...h, completed: !h.completed, streak: h.completed ? Math.max(0, h.streak - 1) : h.streak + 1 }
          : h
      )
    );
  };

  const addHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setHabits((prev) => [{ id: Date.now(), title: newTitle.trim(), streak: 1, completed: false, category: "Focus" }, ...prev]);
    setNewTitle("");
  };

  const visible = habits.filter((h) => filter === "All" || (filter === "Done" ? h.completed : !h.completed));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      <Navbar completedCount={habits.filter((h) => h.completed).length} totalCount={habits.length} />

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        <Reveal variant="fade-up" className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-6 rounded-2xl bg-white border border-slate-200">
            <span className="text-xs text-slate-500 inline-flex items-center gap-1.5"><Flame className="w-4 h-4 text-orange-500" /> Best Streak</span>
            <p className="text-3xl font-bold mt-2">{Math.max(...habits.map((h) => h.streak))} days</p>
          </div>
          <div className="p-6 rounded-2xl bg-white border border-slate-200">
            <span className="text-xs text-slate-500 inline-flex items-center gap-1.5"><Award className="w-4 h-4 text-emerald-600" /> Completion</span>
            <p className="text-3xl font-bold mt-2">{Math.round((habits.filter((h) => h.completed).length / habits.length) * 100)}%</p>
          </div>
          <div className="p-6 rounded-2xl bg-white border border-slate-200">
            <span className="text-xs text-slate-500 inline-flex items-center gap-1.5"><Calendar className="w-4 h-4 text-indigo-600" /> Active Routine</span>
            <p className="text-3xl font-bold mt-2">{habits.length} habits</p>
          </div>
        </Reveal>

        <Reveal variant="slide-left" className="flex flex-wrap items-center justify-between gap-4">
          <form onSubmit={addHabit} className="flex gap-2 flex-1 min-w-[260px]">
            <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Add new daily habit..." className="flex-1 bg-white border border-slate-300 rounded-xl px-4 py-2 text-sm" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"><Plus className="w-4 h-4" /> Add</button>
          </form>
          <div className="flex gap-2">
            {["All", "Pending", "Done"].map((tab) => (
              <button key={tab} onClick={() => setFilter(tab)} className={\`px-3.5 py-2 rounded-xl text-xs font-semibold \${filter === tab ? "bg-indigo-600 text-white" : "bg-white border border-slate-200"}\`}>{tab}</button>
            ))}
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {visible.map((habit, i) => (
            <Reveal key={habit.id} variant="zoom-in" delay={i * 75} className={\`p-5 rounded-2xl border transition \${habit.completed ? "bg-emerald-50 border-emerald-200" : "bg-white border-slate-200"}\`}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-mono text-slate-500">{habit.category}</span>
                <span className="text-xs font-semibold text-orange-600 inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5" /> {habit.streak}d</span>
              </div>
              <h2 className="font-bold text-base mb-5">{habit.title}</h2>
              <button onClick={() => toggleHabit(habit.id)} className={\`w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 \${habit.completed ? "bg-emerald-600 text-white" : "bg-slate-900 text-white"}\`}>
                <CheckCircle2 className="w-4 h-4" /> {habit.completed ? "Completed Today" : "Mark Complete"}
              </button>
            </Reveal>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_STANDARD },
        {
          path: "src/components/Navbar.tsx",
          content: `import React from "react";
import { Flame } from "lucide-react";

export function Navbar({ completedCount, totalCount }: { completedCount: number; totalCount: number }) {
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold">
          <Flame className="w-5 h-5 text-orange-500" />
          <span>HabitForge</span>
        </div>
        <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-100">{completedCount}/{totalCount} Completed</span>
      </div>
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 py-8 px-6 text-xs text-slate-500">
      <div className="max-w-5xl mx-auto flex flex-wrap justify-between gap-4">
        <span>HabitForge Daily Systems</span>
        <span>Built with Modular React Components</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "mod-followup-add-reveal-components",
    taskType: "followup_edit",
    projectName: "Horizon Analytics",
    applicationType: "SaaS Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Add scroll reveal animations using a new src/components/Reveal.tsx component and add a Footer component.",
    planSummary: "Add reusable Reveal and Footer components and wrap existing App sections in Reveal animations.",
    existingFiles: [
      {
        path: "src/App.tsx",
        content: `import React from "react";
import { BarChart3 } from "lucide-react";

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-white p-8">
      <h1 className="text-3xl font-bold flex items-center gap-2"><BarChart3 className="w-6 h-6 text-sky-400" /> Horizon Metrics</h1>
      <p className="text-slate-400 mt-2">Real-time product telemetry.</p>
    </div>
  );
}`,
      },
    ],
    assistantResponse: wrapBuildoraFiles(
      "Created `src/components/Reveal.tsx` and `src/components/Footer.tsx`, and updated `src/App.tsx` to wrap sections in smooth `IntersectionObserver` scroll-reveal animations.",
      [
        {
          path: "src/App.tsx",
          content: `import React from "react";
import { BarChart3 } from "lucide-react";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between font-sans">
      <main className="max-w-5xl mx-auto w-full p-8 space-y-8">
        <Reveal variant="fade-up">
          <h1 className="text-4xl font-bold flex items-center gap-2.5">
            <BarChart3 className="w-7 h-7 text-sky-400" /> Horizon Metrics
          </h1>
          <p className="text-slate-400 mt-2">Real-time product telemetry with smooth scroll reveals.</p>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Reveal variant="slide-left" delay={100} className="p-6 rounded-2xl bg-slate-900 border border-white/10">
            <p className="text-xs text-slate-400 uppercase">Active Sessions</p>
            <p className="text-3xl font-bold mt-2">12,480</p>
          </Reveal>
          <Reveal variant="slide-right" delay={160} className="p-6 rounded-2xl bg-slate-900 border border-white/10">
            <p className="text-xs text-slate-400 uppercase">Conversion Lift</p>
            <p className="text-3xl font-bold mt-2 text-emerald-400">+28.4%</p>
          </Reveal>
        </div>
      </main>
      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_STANDARD },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-white/10 py-6 px-8 text-xs text-slate-500">
      <div className="max-w-5xl mx-auto flex justify-between">
        <span>Horizon Metrics</span>
        <span>Observability Suite</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
];
