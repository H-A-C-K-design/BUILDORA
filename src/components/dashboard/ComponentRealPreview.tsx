"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  Layers,
  LayoutGrid,
  Menu,
  Monitor,
  Palette,
  Plus,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Tablet,
  Terminal,
  Undo2,
  X,
} from "lucide-react";
import type { CatalogComponentItem } from "@/lib/editor/component-catalog";

export default function ComponentRealPreview({
  item,
  interactive = false,
}: {
  item: CatalogComponentItem;
  interactive?: boolean;
}) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [color, setColor] = useState("#0D343E");
  const [cols, setCols] = useState(3);
  const [toggled, setToggled] = useState(true);
  const [step, setStep] = useState(1);

  const cat = item.category;

  if (cat === "Navigation Bar Components" || cat === "Header Components") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center justify-between gap-2 shadow-2xs bld-fade-in">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#111827] truncate">
          <Sparkles className="w-3 h-3 text-[#0D343E]" />
          {item.name.split(" ")[0]}
        </span>
        <div className="flex items-center gap-1 text-[9px] font-medium">
          {["Home", "Docs", "UI"].map((lbl, i) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setActive(i)}
              className={`px-2 py-0.5 rounded-full cursor-pointer transition-colors ${
                active === i ? "bg-[#111827] text-white" : "text-[#6B7280] hover:bg-[#F3F4F6]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        {interactive && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0D343E] text-white px-2.5 py-1 text-[9px] font-semibold">
            CTA <ArrowRight className="w-2.5 h-2.5" />
          </span>
        )}
      </div>
    );
  }

  if (cat === "Sidebar Components" || cat === "Dashboard Navigation") {
    return (
      <div className={`w-full ${interactive ? "max-w-sm h-32" : "h-16"} flex gap-2 bld-slide-in-left`}>
        <div className="w-20 rounded-xl bg-white border border-[#E5E7EB] p-1.5 space-y-1 shadow-2xs">
          {[Home, Layers, Settings].map((Icon, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActive(i)}
              className={`w-full flex items-center gap-1 px-1.5 py-1 rounded-lg text-[8px] font-medium cursor-pointer ${
                active === i ? "bg-[#111827] text-white" : "text-[#6B7280] hover:bg-[#F3F4F6]"
              }`}
            >
              <Icon className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">{["Home", "UI", "Set"][i]}</span>
            </button>
          ))}
        </div>
        <div className="flex-1 rounded-xl bg-white/80 border border-dashed border-[#D1D5DB] p-2 flex flex-col justify-between text-[9px] text-[#6B7280]">
          <span className="font-semibold text-[#111827]">
            {["Overview", "Components", "Settings"][active]}
          </span>
          <div className="flex gap-1">
            <span className="h-3 flex-1 rounded bg-[#F3F4F6]" />
            <span className="h-3 flex-1 rounded bg-[#F3F4F6]" />
          </div>
        </div>
      </div>
    );
  }

  if (cat === "Menu Components") {
    return (
      <div className="relative inline-flex flex-col items-center gap-1 bld-fade-in-up">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] text-white px-3 py-1.5 text-[10px] font-semibold cursor-pointer shadow-sm"
        >
          {open ? <X className="w-3 h-3" /> : <Menu className="w-3 h-3" />}
          <span>{item.name.split(" ")[0]}</span>
          <ChevronDown className="w-3 h-3" />
        </button>
        {(open || interactive) && (
          <div className="rounded-xl bg-white border border-[#E5E7EB] shadow-md px-2 py-1 flex gap-1.5 text-[9px] text-[#374151]">
            <span>Edit</span><span>Copy</span><span className="text-rose-600">Delete</span>
          </div>
        )}
      </div>
    );
  }

  if (cat === "Navigation Indicators") {
    return (
      <div className="w-full max-w-[200px] flex items-center justify-between gap-1 bld-fade-in">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          aria-label="Previous step"
          className="p-1 rounded-full border border-[#E5E7EB] bg-white cursor-pointer"
        >
          <ChevronLeft className="w-3 h-3" />
        </button>
        {[0, 1, 2, 3].map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => setStep(i)}
            className={`w-6 h-6 rounded-full text-[9px] font-bold cursor-pointer transition-all ${
              i < step
                ? "bg-emerald-600 text-white"
                : i === step
                ? "bg-[#111827] text-white scale-110"
                : "bg-white border border-[#D1D5DB] text-[#6B7280]"
            }`}
          >
            {i < step ? <Check className="w-3 h-3 mx-auto" /> : i + 1}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setStep((s) => Math.min(3, s + 1))}
          aria-label="Next step"
          className="p-1 rounded-full border border-[#E5E7EB] bg-white cursor-pointer"
        >
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>
    );
  }

  if (cat === "Tab Components") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] p-1.5 space-y-1.5 bld-zoom-in">
        <div className="flex bg-[#F3F4F6] p-0.5 rounded-full gap-0.5 text-[9px] font-semibold">
          {["Overview", "Code", "Usage"].map((lbl, i) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setActive(i)}
              className={`flex-1 py-1 rounded-full cursor-pointer transition-all ${
                active === i ? "bg-white text-[#111827] shadow-2xs" : "text-[#6B7280]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <p className="text-[9px] text-[#6B7280] px-1.5 truncate">
          {["Active overview metrics", "Live TSX module code", "Copy-ready React example"][active]}
        </p>
      </div>
    );
  }

  if (cat === "Page Transition Components" || cat === "Navigation Animation Components") {
    return (
      <button
        type="button"
        onClick={() => setActive((a) => (a + 1) % 3)}
        className="w-full rounded-xl bg-[#0D343E] text-white px-3 py-2.5 flex items-center justify-between text-[10px] font-semibold cursor-pointer shadow-sm bld-slide-in-right"
      >
        <span>{["Scene A — Hero", "Scene B — Specs", "Scene C — Launch"][active]}</span>
        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[8px]">Switch</span>
      </button>
    );
  }

  if (cat === "Button Components") {
    return (
      <div className="flex items-center gap-2 bld-spring-bounce">
        <button
          type="button"
          onClick={() => setToggled((t) => !t)}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[10px] font-semibold cursor-pointer transition-transform active:scale-95 ${
            toggled ? "bg-[#111827] text-white" : "bg-emerald-600 text-white"
          }`}
        >
          {toggled ? <Plus className="w-3 h-3" /> : <Check className="w-3 h-3" />}
          <span>{item.name.replace(" Button", "")}</span>
        </button>
      </div>
    );
  }

  if (cat === "Footer Components") {
    return (
      <div className="w-full rounded-xl bg-[#0F172A] text-slate-300 px-3 py-2.5 flex items-center justify-between text-[9px] bld-fade-in-up">
        <div>
          <p className="font-bold text-white text-[10px]">Buildora</p>
          <p className="text-slate-400">Docs · Privacy · Terms</p>
        </div>
        <span className="rounded-full bg-white text-[#111827] px-2.5 py-1 text-[9px] font-semibold">
          Join
        </span>
      </div>
    );
  }

  if (cat === "Search Navigation Components") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] px-2.5 py-1.5 flex items-center gap-1.5 text-[10px] shadow-2xs bld-fade-in">
        <Search className="w-3 h-3 text-[#6B7280] shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search studio..."
          className="flex-1 min-w-0 bg-transparent text-[#111827] focus:outline-none text-[10px]"
        />
        <span className="text-[8px] font-mono text-[#9CA3AF] border border-[#E5E7EB] rounded px-1">
          ⌘K
        </span>
      </div>
    );
  }

  if (cat === "Layout Editing Components" || cat === "Page Editing Components") {
    return (
      <div className="w-full space-y-1.5 bld-fade-in">
        <div className="flex items-center justify-between text-[9px] text-[#6B7280]">
          <span className="inline-flex gap-1">
            {[2, 3, 4].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCols(c)}
                className={`px-1.5 rounded cursor-pointer ${cols === c ? "bg-[#111827] text-white" : "bg-white border border-[#E5E7EB]"}`}
              >
                {c} col
              </button>
            ))}
          </span>
          <span className="inline-flex gap-1">
            <Monitor className="w-3 h-3" /><Tablet className="w-3 h-3" /><Smartphone className="w-3 h-3" />
          </span>
        </div>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
          {Array.from({ length: cols }, (_, i) => (
            <div key={i} className="h-7 rounded-lg bg-white border border-dashed border-[#9CA3AF] flex items-center justify-center text-[8px] font-mono text-[#6B7280]">
              {i + 1}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (cat === "Website Customization Components") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] p-2.5 space-y-2 bld-fade-in">
        <div className="flex items-center gap-1.5">
          {["#0D343E", "#6F0D10", "#111827", "#2563EB", "#059669"].map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Select ${hex}`}
              onClick={() => setColor(hex)}
              style={{ backgroundColor: hex }}
              className={`w-4 h-4 rounded-full cursor-pointer ${color === hex ? "ring-2 ring-offset-1 ring-[#111827]" : ""}`}
            />
          ))}
          <Palette className="w-3 h-3 text-[#6B7280] ml-auto" />
        </div>
        <div className="h-4 rounded-lg transition-colors" style={{ backgroundColor: color }} />
      </div>
    );
  }

  if (cat === "Advanced Navigation Effects") {
    if (item.variant === "cli") {
      return (
        <div className="w-full rounded-xl bg-[#0F172A] text-emerald-400 px-3 py-2 font-mono text-[10px] flex items-center gap-1.5 bld-fade-in">
          <Terminal className="w-3 h-3" />
          <span>$ open studio</span>
        </div>
      );
    }
    return (
      <div className="inline-flex items-end gap-1.5 px-3 py-2 rounded-2xl bg-white/90 backdrop-blur border border-[#E5E7EB] shadow-md bld-floating-dock">
        {[Home, Search, LayoutGrid, Sparkles, Settings].map((Icon, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setActive(i)}
            className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-transform hover:scale-125 ${
              active === i ? "bg-[#111827] text-white" : "bg-[#F3F4F6] text-[#4B5563]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}
      </div>
    );
  }

  if (cat === "Dashboard Utility Components") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center justify-between text-[10px] bld-fade-in">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#111827]">
          <Bell className="w-3.5 h-3.5 text-[#0D343E]" />
          {item.name.split(" ")[0]}
        </span>
        <button
          type="button"
          onClick={() => setToggled((t) => !t)}
          className={`w-8 h-4 rounded-full p-0.5 flex cursor-pointer transition-colors ${
            toggled ? "bg-[#0D343E] justify-end" : "bg-[#CBD5E1] justify-start"
          }`}
        >
          <span className="w-3 h-3 rounded-full bg-white" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center justify-between shadow-2xs bld-fade-in">
      <div className="min-w-0">
        <p className="text-[10px] font-bold text-[#111827] truncate">{item.name}</p>
        <p className="text-[9px] text-[#6B7280] font-mono">v1 · Interactive</p>
      </div>
      <div className="w-7 h-7 rounded-lg bg-[#F3F4F6] flex items-center justify-center text-[#0D343E] shrink-0">
        <Undo2 className="w-3.5 h-3.5" />
      </div>
    </div>
  );
}
