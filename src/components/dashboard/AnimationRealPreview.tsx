"use client";

import React, { useEffect, useRef } from "react";
import {
  ArrowRight,
  Bell,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Heart,
  Home,
  Layers,
  Lock,
  Menu,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import type { AnimationEffectItem } from "@/lib/editor/animation-catalog";
import { restartBuildoraClassAnimation } from "@/lib/editor/animations/apply";

function ScenicMedia({ className = "", large = false }: { className?: string; large?: boolean }) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-gradient-to-br from-[#0D343E] via-[#1C5B6A] to-[#6F0D10] ${
        large ? "w-64 h-28" : "w-36 h-16"
      } ${className}`}
    >
      <svg
        viewBox="0 0 180 90"
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <circle cx="136" cy="24" r="12" fill="rgba(255,235,190,0.85)" />
        <path d="M0 90 L42 42 L84 72 L124 34 L180 90 Z" fill="rgba(9,36,43,0.72)" />
        <path d="M0 90 L60 58 L112 78 L156 50 L180 90 Z" fill="rgba(17,24,39,0.58)" />
      </svg>
      <span className="absolute bottom-1.5 left-2 text-[9px] font-semibold text-white/95 drop-shadow">
        Editorial Shot
      </span>
    </div>
  );
}

export default function AnimationRealPreview({
  item,
  replayKey,
  large = false,
}: {
  item: AnimationEffectItem;
  replayKey: number;
  large?: boolean;
}) {
  const animRef = useRef<HTMLDivElement | null>(null);
  const cls = item.bldClassName;
  const n = item.name.toLowerCase();
  const c = item.category;

  useEffect(() => {
    if (replayKey === 0) return;
    restartBuildoraClassAnimation(animRef.current, cls, {
      duration: item.durationMs,
      easing: item.easing,
    });
  }, [replayKey, cls, item.durationMs, item.easing]);

  // 1. Marquee / Logo Slider
  if (n.includes("marquee") || n.includes("logo slider")) {
    return (
      <div className={`w-full overflow-hidden rounded-xl bg-[#0F172A] py-2.5 text-white ${large ? "max-w-md" : ""}`}>
        <div
          ref={animRef}
          className={`flex w-max gap-5 whitespace-nowrap items-center text-[10px] font-semibold tracking-wider ${cls}`}
        >
          {["BUILDORA", "NEXT.JS", "REACT 19", "TAILWIND", "FIRESTORE", "BUILDORA", "NEXT.JS", "REACT 19", "TAILWIND", "FIRESTORE"].map(
            (brand, i) => (
              <span key={`${brand}-${i}`} className="inline-flex items-center gap-1.5 opacity-90">
                <Sparkles className="w-2.5 h-2.5 text-teal-400" />
                {brand}
              </span>
            )
          )}
        </div>
      </div>
    );
  }

  // 2. Loaders — distinct real shapes
  if (c === "Loading Animations") {
    if (n.includes("linear") || n.includes("progress")) {
      return (
        <div className="w-full max-w-[190px] space-y-1.5">
          <div className="h-2.5 rounded-full bg-[#E5E7EB] overflow-hidden">
            <div
              ref={animRef}
              className={`h-full w-full rounded-full bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] ${cls}`}
            />
          </div>
          <p className="text-[9px] text-[#6B7280] font-mono text-center">Loading assets...</p>
        </div>
      );
    }
    if (n.includes("skeleton") || n.includes("shimmer")) {
      return (
        <div className="w-full max-w-[200px] rounded-xl bg-white border border-[#E5E7EB] p-2.5 space-y-2">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 bg-[length:200%_100%] ${cls}`} />
            <div className="flex-1 space-y-1">
              <div className={`h-2 w-4/5 rounded bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 bg-[length:200%_100%] ${cls}`} />
              <div className={`h-2 w-1/2 rounded bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 bg-[length:200%_100%] ${cls}`} />
            </div>
          </div>
        </div>
      );
    }
    if (n.includes("dot")) {
      return (
        <div ref={animRef} className="flex items-center gap-2">
          {[0, 140, 280].map((delay) => (
            <span
              key={delay}
              style={{ animationDelay: `${delay}ms` }}
              className={`w-3 h-3 rounded-full bg-[#0D343E] ${cls}`}
            />
          ))}
        </div>
      );
    }
    if (n.includes("wave") || n.includes("dna")) {
      return (
        <div className="flex items-center gap-1 h-8">
          {[0, 100, 200, 300, 400].map((d) => (
            <span
              key={d}
              style={{ animationDelay: `${d}ms` }}
              className={`w-1.5 h-6 rounded-full bg-[#0D343E] ${cls}`}
            />
          ))}
        </div>
      );
    }
    if (n.includes("dual-ring") || n.includes("dual ring")) {
      return (
        <div className="relative w-10 h-10 flex items-center justify-center">
          <div className={`w-10 h-10 rounded-full border-3 border-[#E5E7EB] border-t-[#0D343E] ${cls}`} />
          <div className="absolute w-6 h-6 rounded-full border-2 border-[#E5E7EB] border-b-[#6F0D10] animate-spin" />
        </div>
      );
    }
    if (n.includes("orbit")) {
      return (
        <div className="relative w-12 h-12 rounded-full border border-dashed border-[#CBD5E1] flex items-center justify-center">
          <span className="w-2.5 h-2.5 rounded-full bg-[#111827]" />
          <span ref={animRef} className={`absolute w-3 h-3 rounded-full bg-[#0D343E] ${cls}`} />
        </div>
      );
    }
    if (n.includes("terminal")) {
      return (
        <div className="w-full max-w-[190px] rounded-xl bg-[#0F172A] text-emerald-400 px-3 py-2 font-mono text-[10px] flex items-center gap-1.5">
          <span>$ compiling...</span>
          <span ref={animRef} className={`w-1.5 h-3.5 bg-emerald-400 inline-block ${cls}`} />
        </div>
      );
    }
    return (
      <div
        ref={animRef}
        className={`${large ? "w-12 h-12 border-4" : "w-9 h-9 border-3"} rounded-full border-[#E5E7EB] border-t-[#0D343E] ${
          n.includes("cube") || n.includes("square") ? "rounded-md border-[#0D343E] bg-[#0D343E]/15" : ""
        } ${cls}`}
      />
    );
  }

  // 3. Text Animations — real headline typography
  if (c === "Text Animations" || n.includes("hero text")) {
    const isTypewriter = n.includes("typewriter");
    const isNeon = n.includes("neon");
    const isGradient = n.includes("gradient") || n.includes("shimmer");
    if (isTypewriter) {
      return (
        <div className="inline-flex items-center font-mono text-xs font-bold text-[#111827] bg-white border border-[#E5E7EB] rounded-lg px-3 py-2">
          <span
            ref={animRef}
            className={`overflow-hidden whitespace-nowrap border-r-2 border-[#0D343E] pr-0.5 ${cls}`}
          >
            Buildora Studio
          </span>
        </div>
      );
    }
    return (
      <div
        ref={animRef}
        className={`${large ? "text-2xl" : "text-sm"} font-bold tracking-tight ${
          isGradient
            ? "bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:220%_auto] bg-clip-text text-transparent"
            : isNeon
            ? "text-[#0EA5E9] bg-[#0F172A] px-3 py-1.5 rounded-xl"
            : "text-[#111827]"
        } ${cls}`}
      >
        Design. Build. Ship.
      </div>
    );
  }

  // 4. Button Animations & Micro button actions
  if (c === "Button Animations" || n.includes("like button") || n.includes("copy success") || n.includes("bookmark")) {
    const isLike = n.includes("like");
    const isCopy = n.includes("copy");
    const isBookmark = n.includes("bookmark");
    const isShimmer = n.includes("shine") || n.includes("gradient") || n.includes("liquid");
    return (
      <button
        ref={animRef as unknown as React.RefObject<HTMLButtonElement>}
        type="button"
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold shadow-sm cursor-pointer ${
          isLike
            ? "bg-rose-600 text-white"
            : isCopy
            ? "bg-emerald-600 text-white"
            : isShimmer
            ? "bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#0D343E] bg-[length:220%_auto] text-white"
            : "bg-[#111827] text-white"
        } ${cls}`}
      >
        {isLike ? (
          <Heart className="w-3.5 h-3.5 fill-current" />
        ) : isCopy ? (
          <Check className="w-3.5 h-3.5" />
        ) : isBookmark ? (
          <Bookmark className="w-3.5 h-3.5 fill-current" />
        ) : null}
        <span>{isLike ? "248 Likes" : isCopy ? "Copied!" : isBookmark ? "Saved" : "Get Started"}</span>
        {!isLike && !isCopy && !isBookmark && <ArrowRight className="w-3.5 h-3.5" />}
      </button>
    );
  }

  // 5. Backgrounds
  if (c === "Background Animations") {
    const isGrid = n.includes("grid") || n.includes("geometric");
    const isMatrix = n.includes("matrix");
    const isBlob = n.includes("blob");
    const isSpot = n.includes("spotlight");
    if (isBlob) {
      return (
        <div
          ref={animRef}
          className={`w-16 h-16 bg-gradient-to-br from-[#0D343E] via-[#0EA5E9] to-[#6F0D10] shadow-md ${cls}`}
        />
      );
    }
    if (isGrid) {
      return (
        <div
          ref={animRef}
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(13,52,62,.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(13,52,62,.22) 1px, transparent 1px)",
            backgroundSize: "14px 14px",
          }}
          className={`w-full ${large ? "h-28" : "h-16"} rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[10px] font-semibold text-[#111827] ${cls}`}
        >
          Animated Grid
        </div>
      );
    }
    if (isMatrix) {
      return (
        <div className="w-full h-16 rounded-xl bg-[#050A0E] text-emerald-400 font-mono text-[9px] p-2 overflow-hidden leading-tight">
          <div ref={animRef} className={cls}>
            01011001 10100101 01101100<br />11001010 00110111 10010110<br />01010110 11010010 00101110
          </div>
        </div>
      );
    }
    return (
      <div
        ref={animRef}
        className={`w-full ${large ? "h-28" : "h-16"} rounded-xl flex items-center justify-center text-white text-[10px] font-semibold ${
          isSpot
            ? "bg-[radial-gradient(circle_at_center,#38bdf8_0%,#0f172a_55%)] bg-[length:180%_180%]"
            : "bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:260%_260%]"
        } ${cls}`}
      >
        {item.name}
      </div>
    );
  }

  // 6. Image Animations — scenic media frame
  if (c === "Image Animations" || n.includes("hero image")) {
    return (
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] shadow-2xs">
        <div ref={animRef} className={cls}>
          <ScenicMedia large={large} />
        </div>
      </div>
    );
  }

  // 7. Navigation Animations — real mini navbar/sidebar/dock
  if (c === "Navigation Animations") {
    if (n.includes("sidebar")) {
      return (
        <div ref={animRef} className={`w-36 rounded-xl bg-white border border-[#E5E7EB] p-2 space-y-1 shadow-sm text-[9px] ${cls}`}>
          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#111827] text-white"><Home className="w-2.5 h-2.5" />Home</div>
          <div className="flex items-center gap-1.5 px-2 py-1 text-[#4B5563]"><Layers className="w-2.5 h-2.5" />Components</div>
        </div>
      );
    }
    if (n.includes("hamburger")) {
      return (
        <div ref={animRef} className={`w-10 h-10 rounded-xl bg-[#111827] text-white flex items-center justify-center shadow-sm ${cls}`}>
          <Menu className="w-4 h-4" />
        </div>
      );
    }
    if (n.includes("dock")) {
      return (
        <div ref={animRef} className={`inline-flex items-center gap-1.5 rounded-2xl bg-white/95 border border-[#E5E7EB] px-2.5 py-1.5 shadow-md ${cls}`}>
          {[Home, Search, Layers, Settings].map((Icon, i) => (
            <span key={i} className={`w-6 h-6 rounded-lg flex items-center justify-center ${i === 0 ? "bg-[#111827] text-white" : "bg-[#F3F4F6] text-[#4B5563]"}`}>
              <Icon className="w-3 h-3" />
            </span>
          ))}
        </div>
      );
    }
    return (
      <div ref={animRef} className={`w-full max-w-[220px] rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center justify-between text-[10px] shadow-2xs ${cls}`}>
        <span className="font-bold text-[#111827]">Buildora</span>
        <div className="flex gap-2 text-[#6B7280]">
          <span className="text-[#111827] font-semibold">Docs</span>
          <span>Blocks</span>
        </div>
      </div>
    );
  }

  // 8. Form Animations
  if (c === "Form Animations") {
    if (n.includes("toggle") || n.includes("switch")) {
      return (
        <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E5E7EB] px-3 py-1.5 text-[10px] font-medium">
          <span>Dark mode</span>
          <div ref={animRef} className={`w-8 h-4 rounded-full bg-[#0D343E] p-0.5 flex justify-end ${cls}`}>
            <span className="w-3 h-3 rounded-full bg-white" />
          </div>
        </div>
      );
    }
    if (n.includes("password")) {
      return (
        <div className="w-full max-w-[190px] space-y-1.5">
          <div className="rounded-lg bg-white border border-[#E5E7EB] px-2.5 py-1.5 flex items-center gap-1.5 text-[10px]">
            <Lock className="w-3 h-3 text-[#6B7280]" />
            <span>••••••••••</span>
          </div>
          <div className="h-1.5 rounded-full bg-[#E5E7EB] overflow-hidden">
            <div ref={animRef} className={`h-full w-4/5 bg-emerald-500 rounded-full ${cls}`} />
          </div>
        </div>
      );
    }
    return (
      <div ref={animRef} className={`w-full max-w-[190px] rounded-xl bg-white border px-3 py-2 text-[10px] space-y-0.5 shadow-2xs ${n.includes("error") || n.includes("shake") ? "border-rose-400" : n.includes("success") ? "border-emerald-500" : "border-[#D1D5DB]"} ${cls}`}>
        <span className="text-[8px] uppercase font-semibold text-[#6B7280] block">Email Address</span>
        <span className="text-[#111827] font-medium">alex@buildora.dev</span>
      </div>
    );
  }

  // 9. Dashboard Animations
  if (c === "Dashboard Animations") {
    if (n.includes("bar") || n.includes("chart")) {
      return (
        <div className="rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-end gap-1.5 h-16">
          {[42, 76, 58, 95, 68].map((pct, i) => (
            <span
              key={i}
              ref={i === 0 ? animRef : undefined}
              style={{ height: `${pct}%`, animationDelay: `${i * 90}ms` }}
              className={`w-3.5 rounded-t bg-gradient-to-t from-[#0D343E] to-[#3C8C99] ${cls}`}
            />
          ))}
        </div>
      );
    }
    return (
      <div ref={animRef} className={`rounded-xl bg-white border border-[#E5E7EB] px-3.5 py-2.5 shadow-2xs min-w-[140px] ${cls}`}>
        <div className="flex items-center justify-between text-[9px] text-[#6B7280]">
          <span>Revenue</span>
          <TrendingUp className="w-3 h-3 text-emerald-600" />
        </div>
        <p className="text-base font-bold text-[#111827] tabular-nums">$48,920</p>
        <span className="text-[9px] font-semibold text-emerald-600">+18.4% live</span>
      </div>
    );
  }

  // 10. Icon Animations & Micro icons
  if (c === "Icon Animations" || n.includes("heart") || n.includes("notification") || n.includes("checkmark")) {
    const Icon = n.includes("heart")
      ? Heart
      : n.includes("notification") || n.includes("bell")
      ? Bell
      : n.includes("check") || n.includes("success")
      ? CheckCircle2
      : n.includes("download")
      ? Download
      : n.includes("star")
      ? Star
      : n.includes("copy")
      ? Copy
      : Rocket;
    return (
      <div
        ref={animRef}
        className={`${large ? "w-14 h-14" : "w-11 h-11"} rounded-2xl bg-white border border-[#E5E7EB] shadow-sm flex items-center justify-center ${
          n.includes("heart") ? "text-rose-600" : n.includes("check") || n.includes("success") ? "text-emerald-600" : "text-[#0D343E]"
        } ${cls}`}
      >
        <Icon className={`${large ? "w-7 h-7" : "w-5 h-5"} ${n.includes("heart") ? "fill-current" : ""}`} />
      </div>
    );
  }

  // 11. Motion Physics (orbit, pendulum, gravity)
  if (c === "Advanced Motion Effects" && (n.includes("orbit") || n.includes("spiral"))) {
    return (
      <div className="relative w-12 h-12 rounded-full border border-dashed border-[#9CA3AF] flex items-center justify-center">
        <span className="w-2.5 h-2.5 rounded-full bg-[#111827]" />
        <span ref={animRef} className={`absolute w-3 h-3 rounded-full bg-[#6F0D10] ${cls}`} />
      </div>
    );
  }

  // 12. 3D Cube / 3D Effects
  if (c === "3D Animations") {
    return (
      <div
        ref={animRef}
        className={`${large ? "w-20 h-20" : "w-14 h-14"} rounded-2xl bg-gradient-to-br from-[#0D343E] via-[#2563EB] to-[#6F0D10] shadow-xl border border-white/40 flex items-center justify-center text-white text-[10px] font-bold ${cls}`}
      >
        3D
      </div>
    );
  }

  // 13. Modal & Popup / Toast
  if (c === "Modal & Popup Animations") {
    return (
      <div
        ref={animRef}
        className={`w-44 rounded-xl bg-white border border-[#E5E7EB] p-2.5 shadow-lg space-y-1 text-left ${cls}`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-[#111827]">{n.includes("toast") ? "Saved!" : "Dialog"}</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        </div>
        <p className="text-[9px] text-[#6B7280] leading-snug">
          {n.includes("tooltip") ? "Anchored hint bubble" : "Changes synced to cloud."}
        </p>
      </div>
    );
  }

  // 14. Page Transitions (real Page A -> Page B)
  if (c === "Page Transition Animations") {
    return (
      <div className="relative w-40 h-16 rounded-xl bg-[#E5E7EB] border border-[#D1D5DB] overflow-hidden shadow-inner">
        <div className="absolute inset-0 p-2 text-[9px] text-[#6B7280] font-medium">Page A</div>
        <div
          ref={animRef}
          className={`absolute inset-0 rounded-xl bg-[#0D343E] text-white p-2 flex flex-col justify-between ${cls}`}
        >
          <span className="text-[9px] font-bold">Page B</span>
          <span className="h-1.5 w-12 rounded bg-white/40" />
        </div>
      </div>
    );
  }

  // 15. Creative & Experimental + Special + Fade/Slide/Zoom/Bounce/Rotate/Flip/Card/Hover/Scroll
  const isGlitch = n.includes("glitch") || n.includes("rgb") || n.includes("vhs") || n.includes("chromatic");
  if (isGlitch) {
    return (
      <div ref={animRef} className={`text-sm font-extrabold tracking-widest uppercase text-[#111827] ${cls}`}>
        BUILDORA
      </div>
    );
  }

  return (
    <div
      ref={animRef}
      className={`${large ? "w-56 p-4" : "w-40 p-2.5"} rounded-xl bg-white border border-[#E5E7EB] shadow-sm text-left space-y-1.5 ${cls}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[9px] font-bold text-[#0D343E]">
          <Sparkles className="w-2.5 h-2.5" />
          Buildora UI
        </span>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
      </div>
      <p className="text-[10px] font-semibold text-[#111827] truncate">{item.name}</p>
      <div className="flex gap-1">
        <span className="h-1.5 flex-1 rounded-full bg-[#E5E7EB]" />
        <span className="h-1.5 w-6 rounded-full bg-[#0D343E]/70" />
      </div>
    </div>
  );
}
