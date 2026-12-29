"use client";

import React from "react";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Heart,
  Image as ImageIcon,
  Loader2,
  Menu,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Zap,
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
  const cls = item.bldClassName;
  const wrapClass = large ? "scale-110" : "scale-95";
  const animStyle: React.CSSProperties = {
    animationDuration: `${item.durationMs}ms`,
    animationTimingFunction: item.easing,
  };

  return (
    <div key={replayKey} className={`w-full flex items-center justify-center ${wrapClass}`}>
      {item.previewKind === "device" && (
        <div className="flex items-end gap-2">
          <div
            style={animStyle}
            className={`w-28 rounded-xl bg-white border border-[#E5E7EB] shadow-md p-2 space-y-1.5 ${cls}`}
          >
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            </div>
            <div className="h-10 rounded-lg bg-gradient-to-br from-[#0D343E] to-[#3C8C99] flex items-end justify-end p-1.5">
              <ShieldCheck className="w-3 h-3 text-teal-100" />
            </div>
          </div>
          <div
            style={animStyle}
            className={`w-9 h-14 rounded-xl bg-[#111827] p-1 shadow-lg ${cls}`}
          >
            <div className="w-full h-full rounded-lg bg-gradient-to-b from-[#6F0D10] to-[#0D343E]" />
          </div>
        </div>
      )}

      {item.previewKind === "logo" && (
        <div
          style={animStyle}
          className={`rounded-2xl bg-[#0D343E] text-white px-4 py-2.5 flex items-center gap-2.5 shadow-md ${cls}`}
        >
          <span className="w-7 h-7 rounded-full border-2 border-dashed border-white/50 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          </span>
          <span className="text-[11px] font-bold tracking-[0.18em]">BUILDORA</span>
        </div>
      )}

      {item.previewKind === "social" && (
        <div
          style={animStyle}
          className={`w-40 rounded-2xl bg-gradient-to-br from-[#6F0D10] via-[#1E293B] to-[#0D343E] text-white p-2.5 space-y-1.5 shadow-md ${cls}`}
        >
          <span className="text-[8px] font-bold bg-white/15 px-1.5 py-0.5 rounded-full">REEL</span>
          <p className="text-[10px] font-bold leading-snug truncate">{item.name}</p>
          <div className="flex items-center gap-2.5 text-[9px] text-rose-100">
            <span className="inline-flex items-center gap-0.5">
              <Heart className="w-2.5 h-2.5 fill-current" /> 1.8k
            </span>
            <span className="inline-flex items-center gap-0.5">
              <MessageCircle className="w-2.5 h-2.5" /> 92
            </span>
          </div>
        </div>
      )}

      {item.previewKind === "title" && (
        <div
          style={animStyle}
          className={`rounded-2xl bg-slate-950 text-white px-4 py-2.5 space-y-1 w-48 ${cls}`}
        >
          <p className="text-[8px] font-mono uppercase tracking-[0.2em] text-teal-400">
            Scene #{item.number}
          </p>
          <p className="text-xs font-bold truncate">{item.name}</p>
          <div className="h-0.5 w-16 bg-gradient-to-r from-teal-400 to-rose-500" />
        </div>
      )}

      {item.previewKind === "ad" && (
        <div
          style={animStyle}
          className={`w-48 rounded-2xl bg-white border border-[#E5E7EB] p-2.5 flex items-center justify-between gap-2 shadow-md ${cls}`}
        >
          <div className="space-y-0.5 min-w-0">
            <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full">
              <Zap className="w-2.5 h-2.5" /> NEW
            </span>
            <p className="text-[10px] font-bold text-[#111827] truncate">{item.name}</p>
          </div>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#0D343E] text-white px-2 py-1 text-[9px] font-semibold shrink-0">
            Go <ArrowRight className="w-2.5 h-2.5" />
          </span>
        </div>
      )}

      {item.previewKind === "branding" && (
        <div
          style={animStyle}
          className={`rounded-2xl bg-[#EFECE6] border border-[#D1D5DB] px-4 py-2 flex items-center gap-3 ${cls}`}
        >
          <span className="text-sm font-extrabold text-[#141414]">Aa Bb</span>
          <div className="flex gap-1">
            {["#0D343E", "#6F0D10", "#141414"].map((hex) => (
              <span
                key={hex}
                style={{ backgroundColor: hex }}
                className="w-4 h-7 rounded-md"
              />
            ))}
          </div>
        </div>
      )}

      {item.previewKind === "hero" && (
        <div
          style={animStyle}
          className={`w-44 rounded-xl bg-white border border-[#E5E7EB] overflow-hidden shadow-sm ${cls}`}
        >
          <div className="px-2.5 py-1 border-b border-[#F3F4F6] text-[8px] font-bold flex justify-between">
            <span>Buildora</span>
            <span className="text-[#9CA3AF]">Docs</span>
          </div>
          <div className="p-2 space-y-1 text-center">
            <p className="text-[9px] font-bold text-[#111827] truncate">{item.name}</p>
            <div className="h-6 rounded-md bg-gradient-to-r from-[#0D343E] to-[#3C8C99]" />
          </div>
        </div>
      )}

      {item.previewKind === "toast" && (
        <div
          style={animStyle}
          className={`rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 shadow-sm flex items-center gap-2 max-w-[190px] ${cls}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-[#111827] truncate">{item.name}</p>
            <p className="text-[8px] text-[#6B7280]">Motion ready</p>
          </div>
        </div>
      )}

      {item.previewKind === "chart" && (
        <div
          style={animStyle}
          className={`rounded-2xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center gap-3 shadow-sm ${cls}`}
        >
          <div>
            <p className="text-[8px] text-[#6B7280]">Growth</p>
            <p className="text-xs font-bold text-[#111827] tabular-nums">$84k</p>
            <span className="text-[8px] font-semibold text-emerald-600 inline-flex items-center gap-0.5">
              <TrendingUp className="w-2.5 h-2.5" /> +24%
            </span>
          </div>
          <div className="flex items-end gap-1 h-11">
            {[40, 72, 54, 96, 78].map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}%` }}
                className="w-2 rounded-t bg-gradient-to-t from-[#0D343E] to-[#3C8C99]"
              />
            ))}
          </div>
        </div>
      )}

      {item.previewKind === "icons" && (
        <div className="grid grid-cols-4 gap-2">
          {[
            { Icon: Star, color: "text-[#0D343E]" },
            { Icon: RefreshCw, color: "text-blue-600" },
            { Icon: Heart, color: "text-rose-600" },
            { Icon: Bell, color: "text-amber-600" },
          ].map(({ Icon, color }, i) => (
            <span
              key={i}
              style={animStyle}
              className={`w-8 h-8 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center ${color} ${cls}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </span>
          ))}
        </div>
      )}

      {item.previewKind === "button" && (
        <span
          style={animStyle}
          className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#0D343E] bg-[length:220%_auto] text-white px-4 py-2 text-[10px] font-semibold shadow-sm ${cls}`}
        >
          <span className="truncate max-w-[130px]">{item.name}</span>
          <ArrowRight className="w-3 h-3 shrink-0" />
        </span>
      )}

      {item.previewKind === "text" && (
        <div className="text-center space-y-0.5 max-w-[200px]">
          <p
            style={animStyle}
            className={`text-sm font-extrabold bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:220%_auto] bg-clip-text text-transparent truncate ${cls}`}
          >
            {item.name}
          </p>
          <p className="text-[9px] text-[#6B7280] font-mono">.{cls}</p>
        </div>
      )}

      {item.previewKind === "loader" && (
        <div className="rounded-2xl bg-white border border-[#E5E7EB] px-4 py-2.5 inline-flex items-center gap-2.5 shadow-sm">
          <span
            style={animStyle}
            className={`w-7 h-7 rounded-full border-2 border-[#0D343E]/20 border-t-[#0D343E] inline-flex items-center justify-center ${cls}`}
          >
            <Loader2 className="w-3.5 h-3.5 text-[#0D343E]" />
          </span>
          <span className="text-[10px] font-semibold text-[#111827] truncate max-w-[120px]">
            {item.name}
          </span>
        </div>
      )}

      {item.previewKind === "background" && (
        <div
          style={animStyle}
          className={`w-44 h-16 rounded-2xl overflow-hidden bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:260%_260%] flex items-center justify-center px-3 text-white ${cls}`}
        >
          <span className="text-[10px] font-bold truncate">{item.name}</span>
        </div>
      )}

      {item.previewKind === "showreel" && (
        <div className="w-44 overflow-hidden rounded-xl bg-slate-950 py-2.5 text-white">
          <div
            style={animStyle}
            className={`flex w-max gap-2 whitespace-nowrap text-[9px] font-bold ${cls}`}
          >
            {["REEL", "MOTION", "3D", "CHARTS", "REEL", "MOTION", "3D", "CHARTS"].map((label, i) => (
              <span key={i} className="px-2 py-0.5 rounded-full bg-white/15">
                {label}
              </span>
            ))}
          </div>
        </div>
      )}

      {item.previewKind === "form" && (
        <div
          style={animStyle}
          className={`w-44 rounded-xl bg-white border border-[#E5E7EB] p-2.5 space-y-1.5 shadow-sm ${cls}`}
        >
          <div className="h-5 rounded-md border border-[#D1D5DB] bg-[#F9FAFB] px-2 flex items-center text-[8px] text-[#9CA3AF]">
            you@example.com
          </div>
          <span className="inline-flex items-center gap-1 text-[8px] font-semibold text-emerald-700">
            <CheckCircle2 className="w-2.5 h-2.5" /> Validated input
          </span>
        </div>
      )}

      {item.previewKind === "modal" && (
        <div
          style={animStyle}
          className={`w-44 rounded-xl bg-white border border-[#E5E7EB] p-2.5 shadow-lg space-y-1 ${cls}`}
        >
          <div className="flex items-center gap-1.5 text-[#0D343E]">
            <Bell className="w-3 h-3" />
            <span className="text-[9px] font-bold truncate">{item.name}</span>
          </div>
          <p className="text-[8px] text-[#6B7280]">Smooth popup entrance</p>
        </div>
      )}

      {item.previewKind === "nav" && (
        <div
          style={animStyle}
          className={`w-44 rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 shadow-sm flex items-center justify-between ${cls}`}
        >
          <span className="text-[9px] font-bold text-[#0D343E] truncate max-w-[90px]">
            {item.name}
          </span>
          <Menu className="w-3.5 h-3.5 text-[#111827] shrink-0" />
        </div>
      )}

      {item.previewKind === "image" && (
        <div
          style={animStyle}
          className={`w-44 h-16 rounded-2xl bg-gradient-to-br from-[#0D343E] via-[#1C5B6A] to-[#6F0D10] px-3 py-2 flex items-end justify-between text-white shadow-md ${cls}`}
        >
          <span className="text-[9px] font-bold truncate">{item.name}</span>
          <ImageIcon className="w-3.5 h-3.5 opacity-80 shrink-0" />
        </div>
      )}

      {item.previewKind === "card" && (
        <div
          style={animStyle}
          className={`w-44 rounded-2xl bg-white border border-[#E5E7EB] p-3 shadow-sm space-y-1 ${cls}`}
        >
          <span className="inline-flex items-center gap-1 text-[8px] font-semibold text-[#0D343E] bg-[#0D343E]/10 px-1.5 py-0.5 rounded-full">
            <Sparkles className="w-2.5 h-2.5" /> {item.category.split(" ")[0]}
          </span>
          <p className="text-[10px] font-bold text-[#111827] truncate">{item.name}</p>
          <p className="text-[8px] text-[#6B7280] font-mono truncate">.{cls}</p>
        </div>
      )}
    </div>
  );
}
