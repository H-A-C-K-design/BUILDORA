"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Blocks,
  Check,
  Code2,
  Copy,
  Layers,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import {
  COMPONENT_CATALOG,
  COMPONENT_CATEGORIES,
  type CatalogComponentItem,
  type ComponentCategory,
} from "@/lib/editor/component-catalog";
import {
  ANIMATION_CATALOG,
  ANIMATION_CATEGORIES,
  type AnimationCategory,
  type AnimationEffectItem,
} from "@/lib/editor/animation-catalog";
import "./animation-previews.css";

const PAGE_SIZE = 24;

function ComponentMiniPreview({ item }: { item: CatalogComponentItem }) {
  if (item.category === "Navigation Bar Components" || item.category === "Header Components") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center justify-between text-[10px]">
        <span className="font-bold text-[#111827] truncate max-w-[90px]">{item.name.split(" ")[0]}</span>
        <div className="flex items-center gap-1.5 text-[#6B7280]">
          <span className="h-1.5 w-6 rounded bg-[#D1D5DB]" />
          <span className="h-1.5 w-6 rounded bg-[#D1D5DB]" />
        </div>
        <span className="rounded-full bg-[#111827] text-white px-2 py-0.5 text-[9px] font-medium">CTA</span>
      </div>
    );
  }
  if (item.category === "Sidebar Components" || item.category === "Dashboard Navigation") {
    return (
      <div className="w-full h-16 flex gap-2">
        <div className="w-16 rounded-xl bg-white border border-[#E5E7EB] p-1.5 space-y-1.5">
          <div className="h-2.5 w-full rounded bg-[#111827]" />
          <div className="h-2 w-4/5 rounded bg-[#E5E7EB]" />
          <div className="h-2 w-3/5 rounded bg-[#E5E7EB]" />
        </div>
        <div className="flex-1 rounded-xl bg-white/70 border border-dashed border-[#D1D5DB] p-2 space-y-1.5">
          <div className="h-2 w-1/2 rounded bg-[#D1D5DB]" />
          <div className="h-6 rounded bg-[#F3F4F6]" />
        </div>
      </div>
    );
  }
  if (item.category === "Footer Components") {
    return (
      <div className="w-full rounded-xl bg-[#0B1220] p-2.5 grid grid-cols-4 gap-2">
        <div className="col-span-2 space-y-1">
          <div className="h-2 w-10 rounded bg-white" />
          <div className="h-1.5 w-3/4 rounded bg-slate-600" />
        </div>
        <div className="space-y-1">
          <div className="h-1.5 w-8 rounded bg-slate-500" />
          <div className="h-1.5 w-6 rounded bg-slate-700" />
        </div>
        <div className="h-4 rounded-full bg-white/15" />
      </div>
    );
  }
  if (item.category === "Button Components") {
    return (
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-[#111827] text-white px-4 py-1.5 text-[10px] font-semibold">
          {item.name.replace(" Button", "")}
        </span>
        <span className="rounded-full border border-[#D1D5DB] bg-white px-3 py-1.5 text-[10px] text-[#4B5563]">
          State
        </span>
      </div>
    );
  }
  if (item.category === "Search Navigation Components") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] p-2 space-y-1.5">
        <div className="rounded-full bg-[#F3F4F6] px-2.5 py-1 flex items-center gap-1.5 text-[9px] text-[#6B7280]">
          <Search className="w-2.5 h-2.5" />
          <span>Search...</span>
        </div>
        <div className="flex gap-1">
          <span className="h-2 w-10 rounded-full bg-[#111827]" />
          <span className="h-2 w-10 rounded-full bg-[#E5E7EB]" />
        </div>
      </div>
    );
  }
  if (item.category === "Website Customization Components") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] p-2.5 space-y-2">
        <div className="flex items-center gap-1.5">
          {["#0D343E", "#6F0D10", "#111827", "#2563EB"].map((hex) => (
            <span key={hex} className="w-4 h-4 rounded-full" style={{ backgroundColor: hex }} />
          ))}
          <Palette className="w-3.5 h-3.5 text-[#6B7280] ml-auto" />
        </div>
        <div className="h-1.5 rounded-full bg-[#E5E7EB] overflow-hidden">
          <div className="h-full w-2/3 bg-[#111827]" />
        </div>
      </div>
    );
  }
  if (item.category === "Advanced Navigation Effects") {
    return item.variant === "cli" ? (
      <div className="w-full rounded-xl bg-slate-950 text-emerald-400 px-3 py-2 font-mono text-[10px] flex items-center gap-1.5">
        <Terminal className="w-3 h-3" />
        <span>$ open blocks</span>
      </div>
    ) : (
      <div className="inline-flex items-end gap-1.5 px-3 py-2 rounded-2xl bg-white/80 border border-[#E5E7EB] shadow-md">
        <span className="w-5 h-5 rounded-lg bg-[#E5E7EB]" />
        <span className="w-6 h-6 rounded-lg bg-[#111827]/70" />
        <span className="w-7 h-7 rounded-lg bg-[#111827]" />
        <span className="w-6 h-6 rounded-lg bg-[#111827]/70" />
        <span className="w-5 h-5 rounded-lg bg-[#E5E7EB]" />
      </div>
    );
  }
  if (item.category === "Tab Components" || item.category === "Navigation Indicators") {
    return (
      <div className="w-full rounded-xl bg-white border border-[#E5E7EB] p-2 space-y-2">
        <div className="flex gap-1 bg-[#F3F4F6] p-0.5 rounded-full">
          <span className="flex-1 h-4 rounded-full bg-white shadow-2xs" />
          <span className="flex-1 h-4 rounded-full" />
          <span className="flex-1 h-4 rounded-full" />
        </div>
        <div className="h-2 w-3/4 rounded bg-[#E5E7EB]" />
      </div>
    );
  }
  if (item.category === "Layout Editing Components" || item.category === "Page Editing Components") {
    return (
      <div className="w-full grid grid-cols-3 gap-1.5">
        <div className="h-10 rounded-lg bg-white border border-dashed border-[#9CA3AF]" />
        <div className="h-10 rounded-lg bg-white border border-[#E5E7EB]" />
        <div className="h-10 rounded-lg bg-white border border-[#E5E7EB]" />
      </div>
    );
  }
  return (
    <div className="w-full rounded-xl bg-white border border-[#E5E7EB] p-2.5 flex items-center justify-between">
      <div className="space-y-1">
        <div className="h-2 w-20 rounded bg-[#111827]" />
        <div className="h-1.5 w-14 rounded bg-[#D1D5DB]" />
      </div>
      <div className="w-8 h-8 rounded-xl bg-[#F3F4F6] flex items-center justify-center text-[#111827]">
        <Layers className="w-4 h-4" />
      </div>
    </div>
  );
}

function AnimationLiveStage({
  item,
  replayKey,
  large = false,
}: {
  item: AnimationEffectItem;
  replayKey: number;
  large?: boolean;
}) {
  const k = item.animKey;

  if (k === "special-marquee") {
    return (
      <div key={replayKey} className="w-full overflow-hidden rounded-xl bg-[#111827] py-2.5 text-white text-[10px] font-semibold">
        <div className="flex w-max gap-5 bc-anim-special-marquee whitespace-nowrap">
          <span>BUILDORA</span>
          <span>MOTION</span>
          <span>REACT</span>
          <span>TAILWIND</span>
          <span>BUILDORA</span>
          <span>MOTION</span>
          <span>REACT</span>
          <span>TAILWIND</span>
        </div>
      </div>
    );
  }

  if (k === "loader-spin") {
    return (
      <div
        key={replayKey}
        className={`${large ? "w-12 h-12 border-4" : "w-8 h-8 border-3"} rounded-full border-[#E5E7EB] border-t-[#111827] bc-anim-loader-spin`}
      />
    );
  }

  if (k === "loader-dots") {
    return (
      <div key={replayKey} className="flex items-center gap-1.5">
        {[0, 140, 280].map((delay) => (
          <span
            key={delay}
            style={{ animationDelay: `${delay}ms` }}
            className="w-2.5 h-2.5 rounded-full bg-[#111827] bc-anim-loader-dots"
          />
        ))}
      </div>
    );
  }

  if (k === "loader-linear") {
    return (
      <div key={replayKey} className="w-full max-w-[180px] h-2.5 rounded-full overflow-hidden bc-anim-loader-linear" />
    );
  }

  if (k === "dash-bars") {
    return (
      <div key={replayKey} className="flex items-end gap-1.5 h-10">
        {[0.55, 0.9, 0.7, 1, 0.6].map((h, i) => (
          <span
            key={i}
            style={{ height: `${Math.round(h * 100)}%`, animationDelay: `${i * 120}ms` }}
            className="w-3 rounded-t bg-[#111827] bc-anim-dash-bars"
          />
        ))}
      </div>
    );
  }

  if (k === "motion-orbit") {
    return (
      <div key={replayKey} className="relative w-12 h-12 rounded-full border border-dashed border-[#9CA3AF] flex items-center justify-center">
        <span className="w-2.5 h-2.5 rounded-full bg-[#111827]" />
        <span className="w-3 h-3 rounded-full bg-teal-600 absolute bc-anim-motion-orbit" />
      </div>
    );
  }

  if (k === "bg-gradient") {
    return (
      <div key={replayKey} className={`w-full ${large ? "h-24" : "h-14"} rounded-xl bc-anim-bg-gradient flex items-center justify-center text-white text-[10px] font-semibold shadow-inner`}>
        {item.name}
      </div>
    );
  }

  if (k === "text-shimmer") {
    return (
      <div
        key={replayKey}
        className={`${large ? "text-xl" : "text-xs"} font-bold bg-clip-text text-transparent bc-anim-text-shimmer`}
      >
        {item.name}
      </div>
    );
  }

  const mappedClass =
    k === "fade-up"
      ? "bc-anim-fade-up"
      : k === "fade-down"
      ? "bc-anim-fade-down"
      : k === "fade-blur"
      ? "bc-anim-fade-blur"
      : k === "slide-left"
      ? "bc-anim-slide-left"
      : k === "slide-right"
      ? "bc-anim-slide-right"
      : k === "zoom-in"
      ? "bc-anim-zoom-in"
      : k === "bounce"
      ? "bc-anim-bounce"
      : k === "rotate-360"
      ? "bc-anim-rotate-360"
      : k === "flip-x"
      ? "bc-anim-flip-x"
      : k === "flip-y"
      ? "bc-anim-flip-y"
      : k === "fx-3d-tilt"
      ? "bc-anim-fx-3d-tilt"
      : k === "page-wipe"
      ? "bc-anim-page-wipe"
      : k === "fx-glitch"
      ? "bc-anim-fx-glitch"
      : k === "icon-shake"
      ? "bc-anim-icon-shake"
      : k === "icon-swing"
      ? "bc-anim-icon-swing"
      : k === "icon-pulse"
      ? "bc-anim-icon-pulse"
      : k === "icon-wave"
      ? "bc-anim-icon-wave"
      : k === "bg-particles"
      ? "bc-anim-bg-particles"
      : "bc-anim-fade-in";

  return (
    <div
      key={replayKey}
      className={`${large ? "px-6 py-4 text-sm" : "px-4 py-2.5 text-[11px]"} rounded-xl bg-[#111827] text-white font-semibold shadow-sm inline-flex items-center gap-1.5 ${mappedClass}`}
    >
      <Sparkles className={`${large ? "w-4 h-4" : "w-3 h-3"} text-teal-400`} />
      <span>{large ? item.name : item.name.split(" ").slice(0, 2).join(" ")}</span>
    </div>
  );
}

export default function ComponentsCatalogClient() {
  const [libraryTab, setLibraryTab] = useState<"components" | "animations">("components");
  const [compCategory, setCompCategory] = useState<ComponentCategory>("All");
  const [animCategory, setAnimCategory] = useState<AnimationCategory>("All");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedExampleId, setCopiedExampleId] = useState<string | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [replayMap, setReplayMap] = useState<Record<string, number>>({});
  const [activeComp, setActiveComp] = useState<CatalogComponentItem | null>(null);
  const [activeAnim, setActiveAnim] = useState<AnimationEffectItem | null>(null);
  const [modalCodeTab, setModalCodeTab] = useState<"code" | "example">("code");
  const [modalReplayKey, setModalReplayKey] = useState(0);

  useEffect(() => {
    if (!activeComp && !activeAnim) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveComp(null);
        setActiveAnim(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeComp, activeAnim]);

  const compCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set("All", COMPONENT_CATALOG.length);
    for (const item of COMPONENT_CATALOG) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, []);

  const animCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set("All", ANIMATION_CATALOG.length);
    for (const item of ANIMATION_CATALOG) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, []);

  const filteredComponents = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return COMPONENT_CATALOG.filter((item) => {
      if (compCategory !== "All" && item.category !== compCategory) return false;
      if (!q) return true;
      return (
        String(item.number) === q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [compCategory, query]);

  const filteredAnimations = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return ANIMATION_CATALOG.filter((item) => {
      if (animCategory !== "All" && item.category !== animCategory) return false;
      if (!q) return true;
      return (
        String(item.number) === q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [animCategory, query]);

  const isAnimTab = libraryTab === "animations";
  const totalFiltered = isAnimTab ? filteredAnimations.length : filteredComponents.length;
  const shownComponents = filteredComponents.slice(0, visibleCount);
  const shownAnimations = filteredAnimations.slice(0, visibleCount);
  const remaining = Math.max(0, totalFiltered - visibleCount);

  const copyText = async (
    value: string,
    id: string,
    setter: React.Dispatch<React.SetStateAction<string | null>>
  ) => {
    await navigator.clipboard.writeText(value).catch(() => {});
    setter(id);
    setTimeout(() => setter((prev) => (prev === id ? null : prev)), 1800);
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E7EB] pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] flex items-center gap-1.5">
            <Blocks className="w-3.5 h-3.5 text-[#111827]" />
            {COMPONENT_CATALOG.length} UI Components · {ANIMATION_CATALOG.length} Animations
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
            {isAnimTab ? "UI/UX Animation Effects Library" : "Navigation & UI Editing Components"}
          </h1>
          <p className="text-xs text-[#6B7280]">
            {isAnimTab
              ? `Preview ${ANIMATION_CATALOG.length} live animations across ${ANIMATION_CATEGORIES.length - 1} categories with copy-ready TSX code and usage examples.`
              : `Browse ${COMPONENT_CATALOG.length} React + TypeScript + Tailwind components across ${COMPONENT_CATEGORIES.length - 1} categories.`}
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder={isAnimTab ? "Search animation or #496..." : "Search component or #189..."}
            className="w-full rounded-full bg-white border border-[#E5E7EB] pl-9 pr-4 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#9CA3AF]"
          />
        </div>
      </div>

      {/* Primary Catalog Switcher */}
      <div className="inline-flex rounded-full bg-white border border-[#E5E7EB] p-1 gap-1 shadow-2xs">
        <button
          type="button"
          onClick={() => {
            setLibraryTab("components");
            setVisibleCount(PAGE_SIZE);
          }}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            !isAnimTab ? "bg-[#111827] text-white" : "text-[#4B5563] hover:text-[#111827]"
          }`}
        >
          UI Components ({COMPONENT_CATALOG.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setLibraryTab("animations");
            setVisibleCount(PAGE_SIZE);
          }}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            isAnimTab ? "bg-[#111827] text-white" : "text-[#4B5563] hover:text-[#111827]"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Animations ({ANIMATION_CATALOG.length})
        </button>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
        {(isAnimTab ? ANIMATION_CATEGORIES : COMPONENT_CATEGORIES).map((cat) => {
          const active = isAnimTab ? animCategory === cat : compCategory === cat;
          const count = (isAnimTab ? animCounts : compCounts).get(cat) ?? 0;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                if (isAnimTab) setAnimCategory(cat as AnimationCategory);
                else setCompCategory(cat as ComponentCategory);
                setVisibleCount(PAGE_SIZE);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                active
                  ? "bg-[#111827] text-white border-[#111827]"
                  : "bg-white text-[#4B5563] border-[#E5E7EB] hover:text-[#111827]"
              }`}
            >
              <span>{cat}</span>
              <span className={`text-[10px] ${active ? "text-white/75" : "text-[#9CA3AF]"}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
        <span>
          Showing {Math.min(visibleCount, totalFiltered)} of {totalFiltered}{" "}
          {isAnimTab ? "animation(s)" : "component(s)"}
        </span>
        {((isAnimTab ? animCategory !== "All" : compCategory !== "All") || query.trim()) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCompCategory("All");
              setAnimCategory("All");
              setVisibleCount(PAGE_SIZE);
            }}
            className="underline hover:text-[#111827] cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {totalFiltered === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E5E7EB] p-10 text-center space-y-2.5">
          <p className="text-sm font-semibold text-[#111827]">No matching items</p>
          <p className="text-xs text-[#6B7280]">Try a different keyword or reset filters.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCompCategory("All");
              setAnimCategory("All");
              setVisibleCount(PAGE_SIZE);
            }}
            className="rounded-full bg-[#111827] text-white px-4 py-1.5 text-xs font-medium cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : !isAnimTab ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shownComponents.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden flex flex-col hover:shadow-md transition-all"
            >
              <div className="h-24 bg-[#F9FAFB] border-b border-[#F3F4F6] px-4 flex items-center justify-center relative">
                <span className="absolute top-2 left-2.5 text-[9px] font-mono font-semibold text-[#9CA3AF]">
                  #{item.number}
                </span>
                <ComponentMiniPreview item={item} />
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280] truncate">
                      {item.category}
                    </span>
                    <span className="text-[10px] font-mono text-[#9CA3AF] truncate shrink-0">
                      {item.exportName}.tsx
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-[#111827]">{item.name}</h2>
                  <p className="text-xs text-[#6B7280] leading-relaxed">{item.description}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] text-[#4B5563]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-[#F3F4F6]">
                  <button
                    type="button"
                    onClick={() => void copyText(item.code, item.id, setCopiedId)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white py-1.5 px-3 text-[11px] font-medium cursor-pointer"
                  >
                    {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedId === item.id ? "Copied" : "Copy TSX"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        `Add the "${item.name}" (#${item.number} · ${item.category}) component as ${item.fileName} and integrate it cleanly into src/App.tsx while preserving the existing design system.`,
                        item.id,
                        setCopiedPromptId
                      )
                    }
                    className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2.5 cursor-pointer"
                    title="Copy AI Studio prompt"
                    aria-label={`Copy AI prompt for ${item.name}`}
                  >
                    {copiedPromptId === item.id ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveComp(item);
                      setActiveAnim(null);
                    }}
                    className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2.5 cursor-pointer"
                    title="View TSX source"
                    aria-label={`View source code for ${item.name}`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shownAnimations.map((item) => {
            const rKey = replayMap[item.id] ?? 0;
            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden flex flex-col hover:shadow-md transition-all"
              >
                <div className="h-28 bg-[#F9FAFB] border-b border-[#F3F4F6] px-4 flex items-center justify-center relative overflow-hidden">
                  <span className="absolute top-2 left-2.5 text-[9px] font-mono font-semibold text-[#9CA3AF]">
                    #{item.number}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setReplayMap((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }))
                    }
                    title="Replay animation"
                    aria-label={`Replay ${item.name}`}
                    className="absolute top-2 right-2 p-1 rounded-full bg-white border border-[#E5E7EB] text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <AnimationLiveStage item={item} replayKey={rKey} />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280] truncate">
                        {item.category}
                      </span>
                      <span className="text-[10px] font-mono text-[#9CA3AF] shrink-0">
                        {item.durationMs}ms
                      </span>
                    </div>
                    <h2 className="text-sm font-semibold text-[#111827]">{item.name}</h2>
                    <p className="text-xs text-[#6B7280] leading-relaxed">{item.description}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] text-[#4B5563]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-[#F3F4F6]">
                    <button
                      type="button"
                      onClick={() => void copyText(item.code, item.id, setCopiedId)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white py-1.5 px-2.5 text-[11px] font-medium cursor-pointer"
                    >
                      {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedId === item.id ? "Copied" : "Code"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText(item.exampleCode, item.id, setCopiedExampleId)}
                      className="inline-flex items-center justify-center gap-1 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2.5 text-[11px] font-medium cursor-pointer"
                      title="Copy usage example TSX"
                    >
                      {copiedExampleId === item.id ? "Copied!" : "Example"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          `Apply the "${item.name}" (#${item.number} · ${item.category}) animation (${item.fileName}, ${item.durationMs}ms, ${item.easing}) cleanly to my website sections with prefers-reduced-motion support.`,
                          item.id,
                          setCopiedPromptId
                        )
                      }
                      className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2 cursor-pointer"
                      title="Copy AI Studio prompt"
                      aria-label={`Copy AI prompt for ${item.name}`}
                    >
                      {copiedPromptId === item.id ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAnim(item);
                        setActiveComp(null);
                        setModalCodeTab("code");
                        setModalReplayKey((k) => k + 1);
                      }}
                      className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2 cursor-pointer"
                      title="Preview animation, code & example"
                      aria-label={`Inspect ${item.name}`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {remaining > 0 && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="rounded-full border border-[#E5E7EB] bg-white hover:bg-[#111827] hover:text-white px-6 py-2 text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
          >
            Load More ({remaining} remaining)
          </button>
        </div>
      )}

      {/* Component Code Modal */}
      {activeComp && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setActiveComp(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[85dvh] rounded-3xl bg-white border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  #{activeComp.number} · {activeComp.category}
                </p>
                <h3 className="text-sm font-semibold text-[#111827] truncate">
                  {activeComp.name}
                </h3>
                <p className="text-[11px] font-mono text-[#6B7280]">
                  {activeComp.fileName} · {activeComp.code.split("\n").length} lines
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void copyText(activeComp.code, activeComp.id, setCopiedId)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#111827] text-white px-3 py-1.5 text-[11px] font-medium cursor-pointer"
                >
                  {copiedId === activeComp.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedId === activeComp.id ? "Copied" : "Copy TSX"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveComp(null)}
                  aria-label="Close code preview"
                  className="p-1.5 rounded-full border border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#4B5563] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 p-5 text-xs font-mono leading-relaxed">
              <code>{activeComp.code}</code>
            </pre>
          </div>
        </div>
      )}

      {/* Animation Preview + Code & Example Modal */}
      {activeAnim && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setActiveAnim(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88dvh] rounded-3xl bg-white border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  #{activeAnim.number} · {activeAnim.category}
                </p>
                <h3 className="text-sm font-semibold text-[#111827] truncate">
                  {activeAnim.name}
                </h3>
                <p className="text-[11px] font-mono text-[#6B7280]">
                  {activeAnim.fileName} · {activeAnim.durationMs}ms · {activeAnim.easing}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalReplayKey((k) => k + 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] px-3 py-1.5 text-[11px] font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Replay
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      modalCodeTab === "code" ? activeAnim.code : activeAnim.exampleCode,
                      activeAnim.id,
                      modalCodeTab === "code" ? setCopiedId : setCopiedExampleId
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[#111827] text-white px-3 py-1.5 text-[11px] font-medium cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {modalCodeTab === "code"
                    ? copiedId === activeAnim.id
                      ? "Copied"
                      : "Copy Code"
                    : copiedExampleId === activeAnim.id
                    ? "Copied"
                    : "Copy Example"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAnim(null)}
                  aria-label="Close animation preview"
                  className="p-1.5 rounded-full border border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#4B5563] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="h-36 bg-[#F9FAFB] border-b border-[#E5E7EB] px-6 flex items-center justify-center overflow-hidden">
              <AnimationLiveStage item={activeAnim} replayKey={modalReplayKey} large />
            </div>

            <div className="px-5 py-2 border-b border-[#E5E7EB] bg-[#FAFAFB] flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setModalCodeTab("code")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  modalCodeTab === "code" ? "bg-[#111827] text-white" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                Component Code
              </button>
              <button
                type="button"
                onClick={() => setModalCodeTab("example")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  modalCodeTab === "example" ? "bg-[#111827] text-white" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                Usage Example
              </button>
            </div>

            <pre className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 p-5 text-xs font-mono leading-relaxed">
              <code>{modalCodeTab === "code" ? activeAnim.code : activeAnim.exampleCode}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
