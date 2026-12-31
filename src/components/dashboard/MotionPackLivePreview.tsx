"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Cpu,
  Database,
  Globe,
  Home,
  Layers,
  Minus,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";
import "@/styles/motion-packs.css";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%";

function BlurTextDemo({ replayKey }: { replayKey: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, [replayKey]);
  return (
    <span key={replayKey} className="inline-flex flex-wrap justify-center gap-x-[0.26em] text-base font-bold text-[#111827]">
      {["Craft", "Living", "Interfaces"].map((w, i) => (
        <span
          key={w}
          className="inline-block transition-all duration-500 ease-out"
          style={{
            opacity: on ? 1 : 0,
            filter: on ? "blur(0px)" : "blur(8px)",
            transform: on ? "translateY(0)" : "translateY(10px)",
            transitionDelay: `${i * 90}ms`,
          }}
        >
          {w}
        </span>
      ))}
    </span>
  );
}

function DecryptDemo({ replayKey }: { replayKey: number }) {
  const target = "BUILDORA AI";
  const [text, setText] = useState(target);
  const [runId, setRunId] = useState(0);
  useEffect(() => {
    let f = 0;
    const t = window.setInterval(() => {
      f += 1;
      setText(
        target
          .split("")
          .map((ch, idx) => (ch === " " || idx < f / 2 ? ch : GLYPHS[(idx + f * 3) % GLYPHS.length]))
          .join("")
      );
      if (f >= target.length * 2) window.clearInterval(t);
    }, 30);
    return () => window.clearInterval(t);
  }, [replayKey, runId]);
  return (
    <span
      onMouseEnter={() => setRunId((n) => n + 1)}
      className="font-mono text-sm font-bold tracking-widest text-[#0D343E] cursor-pointer"
    >
      {text}
    </span>
  );
}

function SplitRevealDemo({ replayKey }: { replayKey: number }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [replayKey]);
  return (
    <span key={replayKey} className="inline-flex overflow-hidden text-lg font-extrabold tracking-tight text-[#111827]">
      {"MOTION".split("").map((ch, idx) => (
        <span
          key={idx}
          className="inline-block transition-transform duration-500 ease-out"
          style={{
            transform: shown ? "translateY(0)" : "translateY(120%)",
            transitionDelay: `${idx * 40}ms`,
          }}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

function SpotlightDemo() {
  const [pos, setPos] = useState({ x: 90, y: 40, active: false });
  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setPos({ x: e.clientX - r.left, y: e.clientY - r.top, active: true });
      }}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      className="relative w-full max-w-[210px] overflow-hidden rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-center"
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: pos.active ? 1 : 0.45,
          background: `radial-gradient(120px circle at ${pos.x}px ${pos.y}px, rgba(13,52,62,0.22), transparent 72%)`,
        }}
      />
      <p className="relative z-10 text-xs font-semibold text-[#111827]">Move Cursor Here</p>
    </div>
  );
}

function TiltDemo() {
  const [t, setT] = useState({ rx: 0, ry: 0 });
  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        setT({ rx: -py * 20, ry: px * 20 });
      }}
      onMouseLeave={() => setT({ rx: 0, ry: 0 })}
      className="rounded-xl bg-gradient-to-br from-[#0D343E] to-[#111827] text-white px-5 py-3 shadow-md transition-transform duration-150 ease-out cursor-pointer"
      style={{ transform: `perspective(420px) rotateX(${t.rx}deg) rotateY(${t.ry}deg)` }}
    >
      <p className="text-[11px] font-semibold">3D Tilt Card</p>
    </div>
  );
}

function MagnetDemo() {
  const [o, setO] = useState({ x: 0, y: 0 });
  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setO({
          x: (e.clientX - (r.left + r.width / 2)) * 0.32,
          y: (e.clientY - (r.top + r.height / 2)) * 0.32,
        });
      }}
      onMouseLeave={() => setO({ x: 0, y: 0 })}
      className="p-3"
    >
      <span
        className="inline-block rounded-full bg-[#111827] text-white px-4 py-1.5 text-[11px] font-semibold transition-transform duration-150"
        style={{ transform: `translate3d(${o.x}px, ${o.y}px, 0)` }}
      >
        Magnetic CTA
      </span>
    </div>
  );
}

function ClickSparkDemo() {
  const [sparks, setSparks] = useState<Array<{ id: number; x: number; y: number }>>([]);
  return (
    <div
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const id = Date.now() + Math.random();
        setSparks((p) => [...p.slice(-3), { id, x: e.clientX - r.left, y: e.clientY - r.top }]);
        window.setTimeout(() => setSparks((p) => p.filter((s) => s.id !== id)), 520);
      }}
      className="relative w-full h-full flex items-center justify-center cursor-pointer select-none"
    >
      <span className="rounded-full border border-[#E5E7EB] bg-white px-4 py-1.5 text-[11px] font-semibold text-[#111827]">
        Click for Sparks
      </span>
      {sparks.map((s) =>
        [0, 45, 90, 135, 180, 225, 270, 315].map((ang) => (
          <span
            key={`${s.id}-${ang}`}
            className="mp-spark pointer-events-none absolute w-2.5 h-0.5 rounded-full bg-amber-500"
            style={{ left: s.x, top: s.y, ["--mp-ang" as string]: `${ang}deg` }}
          />
        ))
      )}
    </div>
  );
}

function DotGridDemo() {
  const [p, setP] = useState({ x: 50, y: 50 });
  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setP({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
      }}
      className="relative w-full h-full flex items-center justify-center overflow-hidden"
    >
      <div
        className="mp-dot-pattern absolute inset-0"
        style={{
          maskImage: `radial-gradient(circle 80px at ${p.x}% ${p.y}%, #000 10%, rgba(0,0,0,0.2) 100%)`,
          WebkitMaskImage: `radial-gradient(circle 80px at ${p.x}% ${p.y}%, #000 10%, rgba(0,0,0,0.2) 100%)`,
        }}
      />
      <span className="relative z-10 text-[11px] font-semibold text-[#0D343E]">Hover Grid</span>
    </div>
  );
}

function TickerDemo({ replayKey }: { replayKey: number }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 1000);
      setVal(Math.round(12480 * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [replayKey]);
  return <span className="font-display text-2xl font-bold tabular-nums text-[#111827]">{val.toLocaleString()}+</span>;
}

function TerminalDemo() {
  const lines = ["$ buildora init app", "✓ Motion packs ready", "✓ Preview compiled"];
  const [step, setStep] = useState(1);
  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => (s >= lines.length ? 1 : s + 1)), 1200);
    return () => window.clearInterval(id);
  }, [lines.length]);
  return (
    <div className="w-full max-w-[210px] rounded-xl bg-[#0F172A] text-slate-100 p-2.5 font-mono text-[10px] space-y-0.5">
      {lines.slice(0, step).map((l, i) => (
        <p key={i} className={l.startsWith("✓") ? "text-emerald-400" : "text-slate-200"}>
          {l}
          {i === step - 1 && <span className="mp-caret ml-1 inline-block w-1.5 h-3 bg-white align-middle" />}
        </p>
      ))}
    </div>
  );
}

function SlidingTabsDemo() {
  const [active, setActive] = useState(0);
  const tabs = ["UI", "Motion", "Code"];
  return (
    <div className="relative inline-flex rounded-full bg-white p-1 border border-[#E5E7EB]">
      <div
        className="absolute inset-y-1 rounded-full bg-[#111827] transition-all duration-300"
        style={{ width: "calc(33.33% - 3px)", left: `calc(${active * 33.33}% + 2px)` }}
      />
      {tabs.map((t, i) => (
        <button
          key={t}
          type="button"
          onClick={() => setActive(i)}
          className={`relative z-10 w-14 py-1 text-[10px] font-semibold cursor-pointer ${
            active === i ? "text-white" : "text-[#4B5563]"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

function RippleDemo() {
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);
  return (
    <button
      type="button"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const id = Date.now() + Math.random();
        setRipples((p) => [...p.slice(-2), { id, x: e.clientX - r.left, y: e.clientY - r.top }]);
        window.setTimeout(() => setRipples((p) => p.filter((x) => x.id !== id)), 580);
      }}
      className="relative overflow-hidden rounded-full bg-[#111827] text-white px-5 py-2 text-[11px] font-semibold cursor-pointer"
    >
      <span className="relative z-10">Press Ripple</span>
      {ripples.map((rp) => (
        <span
          key={rp.id}
          className="mp-ripple-circle pointer-events-none absolute w-10 h-10 -ml-5 -mt-5 rounded-full bg-white/40"
          style={{ left: rp.x, top: rp.y }}
        />
      ))}
    </button>
  );
}

function AccordionDemo() {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full max-w-[210px] rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-[#111827] cursor-pointer"
      >
        <span>Click to expand</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div className="grid transition-all duration-300" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
        <div className="overflow-hidden">
          <p className="px-3 pb-2 text-[10px] text-[#6B7280]">Smooth CSS grid-row motion.</p>
        </div>
      </div>
    </div>
  );
}

function SpringSwitchDemo() {
  const [on, setOn] = useState(true);
  return (
    <button
      type="button"
      onClick={() => setOn((v) => !v)}
      className={`relative w-14 h-8 rounded-full p-1 transition-colors cursor-pointer ${on ? "bg-[#111827]" : "bg-amber-200"}`}
      aria-label="Toggle switch preview"
    >
      <span
        className="w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center transition-transform duration-300"
        style={{
          transform: on ? "translateX(24px)" : "translateX(0px)",
          transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      >
        {on ? <Moon className="w-3.5 h-3.5 text-[#111827]" /> : <Sun className="w-3.5 h-3.5 text-amber-600" />}
      </span>
    </button>
  );
}

function CheckboxDemo() {
  const [checked, setChecked] = useState(true);
  return (
    <button
      type="button"
      onClick={() => setChecked((c) => !c)}
      className="inline-flex items-center gap-2 text-xs font-medium text-[#111827] cursor-pointer"
    >
      <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${checked ? "bg-[#111827] border-[#111827]" : "bg-white border-slate-300"}`}>
        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-none stroke-white stroke-2">
          <path
            d="M3 8.5l3 3 7-7"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: 20,
              strokeDashoffset: checked ? 0 : 20,
              transition: "stroke-dashoffset 280ms ease-out",
            }}
          />
        </svg>
      </span>
      <span>Motion Ready</span>
    </button>
  );
}

function DockDemo() {
  const [hovered, setHovered] = useState<number | null>(null);
  return (
    <div onMouseLeave={() => setHovered(null)} className="inline-flex items-end gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white px-2.5 py-2 shadow-2xs">
      {[Home, Search, Sparkles, Layers, Settings].map((Icon, i) => {
        const dist = hovered === null ? 99 : Math.abs(hovered - i);
        const scale = dist === 0 ? 1.32 : dist === 1 ? 1.12 : 1;
        return (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setHovered(i)}
            aria-label={`Dock item ${i + 1}`}
            className="w-7 h-7 rounded-lg bg-[#F3F4F6] hover:bg-[#111827] hover:text-white flex items-center justify-center transition-all origin-bottom cursor-pointer"
            style={{ transform: `scale(${scale})` }}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}
    </div>
  );
}

function RotatingBadgeDemo() {
  const words = ["Faster", "Sharper", "Animated", "Verified"];
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setIdx((i) => (i + 1) % words.length), 1600);
    return () => window.clearInterval(id);
  }, [words.length]);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] text-white px-3.5 py-1.5 text-[11px] font-semibold">
      <span className="text-white/60">Build</span>
      <span key={words[idx]} className="mp-blur-fade text-amber-300">{words[idx]}</span>
    </span>
  );
}

function CounterDemo() {
  const [n, setN] = useState(8);
  return (
    <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-white px-2 py-1">
      <button type="button" onClick={() => setN((v) => Math.max(0, v - 1))} aria-label="Minus" className="w-6 h-6 rounded-full bg-[#F3F4F6] hover:bg-[#111827] hover:text-white flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
      <span key={n} className="mp-blur-fade w-6 text-center font-mono text-xs font-bold tabular-nums">{n}</span>
      <button type="button" onClick={() => setN((v) => v + 1)} aria-label="Plus" className="w-6 h-6 rounded-full bg-[#F3F4F6] hover:bg-[#111827] hover:text-white flex items-center justify-center cursor-pointer"><Plus className="w-3 h-3" /></button>
    </div>
  );
}

function CopyDemo() {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        setOk(true);
        window.setTimeout(() => setOk(false), 1400);
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#111827] cursor-pointer"
    >
      {ok ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{ok ? "Copied!" : "Copy Code"}</span>
    </button>
  );
}

function ProgressDemo() {
  const [pct, setPct] = useState(68);
  return (
    <div className="w-full max-w-[200px] space-y-1.5">
      <div className="h-2 rounded-full bg-[#E5E7EB] overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-[#0D343E] to-emerald-500 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex items-center justify-between text-[10px] font-medium text-[#6B7280]">
        <span className="tabular-nums">{pct}%</span>
        <button type="button" onClick={() => setPct((p) => (p >= 100 ? 24 : Math.min(100, p + 26)))} className="text-[#0D343E] underline cursor-pointer">Step</button>
      </div>
    </div>
  );
}

export default function MotionPackLivePreview({ id, replayKey = 0 }: { id: string; replayKey?: number }) {
  switch (id) {
    case "rb-blur-text": return <BlurTextDemo replayKey={replayKey} />;
    case "rb-shiny-text": return <span className="mp-shiny-text text-lg font-bold">Shiny Metallic</span>;
    case "rb-gradient-text": return <span className="mp-gradient-text text-lg font-extrabold">Gradient Flow</span>;
    case "rb-decrypted-text": return <DecryptDemo replayKey={replayKey} />;
    case "rb-split-reveal": return <SplitRevealDemo replayKey={replayKey} />;
    case "rb-spotlight-card": return <SpotlightDemo />;
    case "rb-tilted-card": return <TiltDemo />;
    case "rb-magnet-button": return <MagnetDemo />;
    case "rb-click-spark": return <ClickSparkDemo />;
    case "rb-glare-hover":
      return (
        <div className="group relative overflow-hidden rounded-xl bg-[#0D343E] text-white px-5 py-3 text-xs font-semibold cursor-pointer">
          Hover Glare Sweep
          <div className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700" style={{ background: "linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.45) 50%, transparent 65%)" }} />
        </div>
      );
    case "rb-aurora-surface":
      return (
        <div className="relative overflow-hidden rounded-xl bg-slate-950 text-white w-full h-full flex items-center justify-center">
          <div className="mp-aurora-blob absolute -inset-6 opacity-65 blur-xl" style={{ background: "radial-gradient(circle at 30% 40%, #0d9488 0%, transparent 50%), radial-gradient(circle at 75% 60%, #0284c7 0%, transparent 50%), radial-gradient(circle at 50% 80%, #d97706 0%, transparent 45%)" }} />
          <span className="relative z-10 text-xs font-semibold">Aurora Mesh</span>
        </div>
      );
    case "rb-dot-grid": return <DotGridDemo />;
    case "mu-border-beam":
      return (
        <div className="relative overflow-hidden rounded-xl p-[1.5px]">
          <div className="mp-border-beam-conic absolute -inset-[100%]" style={{ background: "conic-gradient(from 0deg, transparent 250deg, #0D343E 300deg, #D97706 340deg, transparent 360deg)" }} />
          <div className="relative z-10 rounded-[10.5px] bg-white px-5 py-3 text-xs font-semibold text-[#111827]">Border Beam</div>
        </div>
      );
    case "mu-shimmer-btn":
      return (
        <button type="button" className="relative overflow-hidden rounded-full bg-[#111827] text-white px-5 py-2 text-[11px] font-semibold cursor-pointer">
          <span className="mp-shimmer-bar pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          <span className="relative z-10">Shimmer CTA</span>
        </button>
      );
    case "mu-marquee":
      return (
        <div className="mp-marquee-wrap overflow-hidden w-full">
          <div className="mp-marquee-track gap-2">
            {["React Bits", "Magic UI", "Animate UI", "Buildora", "React Bits", "Magic UI", "Animate UI", "Buildora"].map((t, i) => (
              <span key={i} className="shrink-0 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-[10px] font-semibold text-[#374151]">{t}</span>
            ))}
          </div>
        </div>
      );
    case "mu-number-ticker": return <TickerDemo replayKey={replayKey} />;
    case "mu-animated-beam":
      return (
        <div className="relative w-full max-w-[200px] flex items-center justify-between">
          <svg className="pointer-events-none absolute inset-0 w-full h-full" preserveAspectRatio="none">
            <line x1="12%" y1="50%" x2="88%" y2="50%" stroke="#E5E7EB" strokeWidth="2" />
            <line x1="12%" y1="50%" x2="88%" y2="50%" stroke="#0D343E" strokeWidth="2.5" className="mp-beam-path" />
          </svg>
          {[Globe, Cpu, Database].map((Icon, i) => (
            <div key={i} className="relative z-10 w-8 h-8 rounded-full border border-[#E5E7EB] bg-white flex items-center justify-center"><Icon className="w-3.5 h-3.5 text-[#111827]" /></div>
          ))}
        </div>
      );
    case "mu-orbiting-rings":
      return (
        <div className="relative w-20 h-20 flex items-center justify-center">
          <div className="w-7 h-7 rounded-full bg-[#111827] text-white flex items-center justify-center z-10"><Sparkles className="w-3.5 h-3.5" /></div>
          <div className="mp-orbit-ring absolute inset-0 rounded-full border border-dashed border-slate-300">
            <div className="mp-orbit-item absolute -top-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border border-slate-200 flex items-center justify-center"><Code2 className="w-2.5 h-2.5" /></div>
            <div className="mp-orbit-item absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border border-slate-200 flex items-center justify-center"><Zap className="w-2.5 h-2.5" /></div>
          </div>
        </div>
      );
    case "mu-retro-grid":
      return (
        <div className="relative w-full h-full overflow-hidden flex items-center justify-center">
          <div className="mp-retro-grid absolute inset-x-[-20%] bottom-[-40%] h-[160%] opacity-65" />
          <span className="relative z-10 text-xs font-bold text-[#0D343E]">Retro Grid</span>
        </div>
      );
    case "mu-meteors":
      return (
        <div className="relative w-full h-full overflow-hidden bg-slate-950 text-white flex items-center justify-center">
          {["20%", "48%", "75%"].map((left, i) => (
            <span key={i} className="mp-meteor pointer-events-none absolute top-0 h-0.5 w-12 rounded-full bg-gradient-to-r from-white to-transparent" style={{ left, animationDelay: `${i * 0.6}s` }} />
          ))}
          <span className="relative z-10 text-xs font-semibold">Meteors</span>
        </div>
      );
    case "mu-interactive-hover-btn":
      return (
        <button type="button" className="group relative overflow-hidden rounded-full border border-slate-300 bg-white px-5 py-1.5 text-[11px] font-semibold text-[#111827] cursor-pointer">
          <span className="flex items-center gap-1.5 transition-all duration-300 group-hover:translate-x-8 group-hover:opacity-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#111827]" />
            <span>Hover Me</span>
          </span>
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1 bg-[#111827] text-white -translate-x-3 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
            <span>Go</span>
            <ArrowRight className="w-3 h-3" />
          </span>
        </button>
      );
    case "mu-blur-fade":
      return <span key={replayKey} className="mp-blur-fade rounded-xl bg-white border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#111827]">Blur Fade In</span>;
    case "mu-dot-pattern":
      return (
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
          <div className="mp-dot-pattern absolute inset-0 opacity-75" style={{ maskImage: "radial-gradient(ellipse at center, #000 30%, transparent 80%)", WebkitMaskImage: "radial-gradient(ellipse at center, #000 30%, transparent 80%)" }} />
          <span className="relative z-10 text-xs font-semibold text-[#111827]">Dot Pattern</span>
        </div>
      );
    case "mu-terminal": return <TerminalDemo />;
    case "au-sliding-tabs": return <SlidingTabsDemo />;
    case "au-ripple-btn": return <RippleDemo />;
    case "au-accordion": return <AccordionDemo />;
    case "au-spring-switch": return <SpringSwitchDemo />;
    case "au-animated-checkbox": return <CheckboxDemo />;
    case "au-floating-dock": return <DockDemo />;
    case "au-rotating-badge": return <RotatingBadgeDemo />;
    case "au-sliding-counter": return <CounterDemo />;
    case "au-copy-btn": return <CopyDemo />;
    case "au-progress-bar": return <ProgressDemo />;
    case "au-pulse-dot":
      return (
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
          </span>
          <span>Live System</span>
        </span>
      );
    case "au-magnetic-tooltip":
      return (
        <div className="group relative inline-flex justify-center">
          <span className="rounded-full border border-[#E5E7EB] bg-white px-4 py-1.5 text-[11px] font-semibold text-[#111827]">Hover Tip</span>
          <span className="pointer-events-none absolute -top-8 whitespace-nowrap rounded-lg bg-[#111827] px-2.5 py-1 text-[10px] text-white opacity-0 translate-y-1 transition-all group-hover:opacity-100 group-hover:translate-y-0">Spring Tooltip</span>
        </div>
      );
    default:
      return <span className="text-xs font-medium text-[#6B7280]">{id}</span>;
  }
}
