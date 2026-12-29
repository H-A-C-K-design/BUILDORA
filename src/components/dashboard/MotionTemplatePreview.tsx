"use client";

import React from "react";
import {
  ArrowRight,
  Bell,
  Heart,
  RefreshCw,
  Sparkles,
  Star,
  TrendingUp,
  Zap,
  CheckCircle2,
} from "lucide-react";
import type { MotionTemplateItem } from "@/lib/editor/motion-templates";

export default function MotionTemplatePreview({
  item,
  replayKey,
  large = false,
}: {
  item: MotionTemplateItem;
  replayKey: number;
  large?: boolean;
}) {
  const wrapClass = large ? "scale-110" : "scale-95";

  return (
    <div key={replayKey} className={`w-full flex items-center justify-center ${wrapClass}`}>
      {item.category === "Devices" && (
        <div className="flex items-end gap-2">
          <div className="w-28 rounded-xl bg-white border border-[#E5E7EB] shadow-md p-2 space-y-1.5 bld-zoom-perspective">
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            </div>
            <div className="h-10 rounded-lg bg-gradient-to-br from-[#0D343E] to-[#3C8C99]" />
          </div>
          <div className="w-10 h-16 rounded-xl bg-[#111827] p-1 shadow-lg bld-floating-motion">
            <div className="w-full h-full rounded-lg bg-gradient-to-b from-[#6F0D10] to-[#0D343E]" />
          </div>
        </div>
      )}

      {item.category === "Logos" && (
        <div className="rounded-2xl bg-[#0D343E] text-white px-5 py-3 flex items-center gap-2.5 shadow-md bld-circular-mask-reveal">
          <div className="relative w-8 h-8 flex items-center justify-center">
            <span className="absolute inset-0 rounded-full border-2 border-dashed border-white/50 bld-rotate-360" />
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          </div>
          <span className="text-xs font-bold tracking-[0.18em] bld-fade-in-up">BUILDORA</span>
        </div>
      )}

      {item.category === "Social media" && (
        <div className="w-40 rounded-2xl bg-gradient-to-br from-[#6F0D10] via-[#1E293B] to-[#0D343E] text-white p-3 space-y-1.5 shadow-md bld-slide-in-up">
          <span className="text-[8px] font-bold bg-white/15 px-1.5 py-0.5 rounded-full">REEL</span>
          <p className="text-[10px] font-bold leading-snug">Ship motion-rich UI fast.</p>
          <span className="inline-flex items-center gap-1 text-[9px] text-rose-200 bld-heart-beat">
            <Heart className="w-2.5 h-2.5 fill-current" /> 1.4k
          </span>
        </div>
      )}

      {item.category === "Video titles" && (
        <div className="rounded-2xl bg-slate-950 text-white px-5 py-3 space-y-1.5 w-48">
          <p className="text-[8px] font-mono uppercase tracking-[0.2em] text-teal-400 bld-fade-in-down">
            Chapter 01
          </p>
          <p className="text-xs font-bold bld-text-mask-reveal">Kinetic Web UI</p>
          <div className="h-0.5 w-16 bg-gradient-to-r from-teal-400 to-rose-500 bld-progress-bar-fill" />
        </div>
      )}

      {item.category === "Ads" && (
        <div className="w-48 rounded-2xl bg-white border border-[#E5E7EB] p-3 flex items-center justify-between gap-2 shadow-md bld-zoom-bounce">
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full">
              <Zap className="w-2.5 h-2.5" /> v2.0
            </span>
            <p className="text-[10px] font-bold text-[#111827]">500 Presets</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#0D343E] bg-[length:220%_auto] text-white px-2.5 py-1 text-[9px] font-semibold bld-button-shine">
            Go <ArrowRight className="w-2.5 h-2.5" />
          </span>
        </div>
      )}

      {item.category === "Branding" && (
        <div className="rounded-2xl bg-[#EFECE6] border border-[#D1D5DB] px-4 py-2.5 flex items-center gap-3">
          <span className="text-sm font-extrabold text-[#141414] bld-slide-in-left">Aa Bb</span>
          <div className="flex gap-1 bld-slide-in-right">
            {["#0D343E", "#6F0D10", "#141414"].map((hex, i) => (
              <span
                key={hex}
                style={{ backgroundColor: hex, animationDelay: `${i * 100}ms` }}
                className="w-5 h-8 rounded-md bld-staggered-fade"
              />
            ))}
          </div>
        </div>
      )}

      {item.category === "Websites" && (
        <div className="w-44 rounded-xl bg-white border border-[#E5E7EB] overflow-hidden shadow-sm">
          <div className="px-2.5 py-1 border-b border-[#F3F4F6] text-[8px] font-bold flex justify-between bld-navbar-slide-down">
            <span>Buildora</span>
            <span className="text-[#9CA3AF]">Docs</span>
          </div>
          <div className="p-2 space-y-1.5 text-center">
            <p className="text-[9px] font-bold text-[#111827] bld-hero-text-reveal">Live Motion</p>
            <div className="h-7 rounded-lg bg-gradient-to-r from-[#0D343E] to-[#3C8C99] bld-zoom-in-up" />
          </div>
        </div>
      )}

      {item.category === "UI elements" && (
        <div className="space-y-1.5">
          <div className="rounded-xl bg-white border border-[#E5E7EB] px-3 py-1.5 shadow-sm flex items-center gap-1.5 text-[9px] font-medium bld-toast-slide">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Published cleanly
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[9px] font-semibold text-emerald-800 bld-spring-motion">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 bld-live-status-indicator" />
            Online
          </div>
        </div>
      )}

      {item.category === "Charts" && (
        <div className="rounded-2xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center gap-3 shadow-sm bld-fade-in-up">
          <div>
            <p className="text-[8px] text-[#6B7280]">Growth</p>
            <p className="text-xs font-bold text-[#111827] tabular-nums">$84k</p>
            <span className="text-[8px] font-semibold text-emerald-600 inline-flex items-center gap-0.5">
              <TrendingUp className="w-2.5 h-2.5" /> +24%
            </span>
          </div>
          <div className="flex items-end gap-1 h-12">
            {[40, 72, 54, 96, 78].map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}
                className="w-2.5 rounded-t bg-gradient-to-t from-[#0D343E] to-[#3C8C99] bld-chart-bar-grow"
              />
            ))}
          </div>
        </div>
      )}

      {item.category === "Icons" && (
        <div className="grid grid-cols-4 gap-2">
          <span className="w-8 h-8 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#0D343E] bld-icon-bounce"><Star className="w-3.5 h-3.5" /></span>
          <span className="w-8 h-8 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-blue-600 bld-icon-spin"><RefreshCw className="w-3.5 h-3.5" /></span>
          <span className="w-8 h-8 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-rose-600 bld-icon-pulse"><Heart className="w-3.5 h-3.5 fill-current" /></span>
          <span className="w-8 h-8 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-amber-600 bld-icon-swing"><Bell className="w-3.5 h-3.5" /></span>
        </div>
      )}

      {item.category === "Buttons" && (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#0D343E] bg-[length:220%_auto] text-white px-3 py-1.5 text-[10px] font-semibold bld-button-shine">
            Shine <ArrowRight className="w-3 h-3" />
          </span>
          <span className="rounded-full bg-[#6F0D10] text-white px-3 py-1.5 text-[10px] font-semibold bld-button-ripple">
            Pulse
          </span>
        </div>
      )}

      {item.category === "Text" && (
        <div className="space-y-1 text-center">
          <p className="text-sm font-extrabold bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:220%_auto] bg-clip-text text-transparent bld-text-shimmer">
            Motion Speaks
          </p>
          <p className="inline-block font-mono text-[9px] text-[#4B5563] overflow-hidden whitespace-nowrap border-r border-[#111827] pr-0.5 bld-typewriter">
            CSS + React ready
          </p>
        </div>
      )}

      {item.category === "Backgrounds" && (
        <div className="relative w-44 h-16 rounded-2xl overflow-hidden bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:260%_260%] flex items-center justify-center bld-aurora-background">
          <span className="absolute w-12 h-12 bg-white/25 bld-blob-morph" />
          <span className="relative z-10 text-white text-[10px] font-bold">Aurora Loop</span>
        </div>
      )}

      {item.category === "Showreels" && (
        <div className="w-44 overflow-hidden rounded-xl bg-slate-950 py-2.5 text-white bld-zoom-in">
          <div className="flex w-max gap-2.5 whitespace-nowrap bld-infinite-marquee text-[9px] font-bold">
            {["REEL", "MOTION", "3D", "CHARTS", "REEL", "MOTION", "3D", "CHARTS"].map((label, i) => (
              <span key={i} className="px-2 py-0.5 rounded-full bg-white/15">{label}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
