"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Blocks,
  Check,
  Code2,
  Copy,
  Download,
  RotateCcw,
  Search,
  Sparkles,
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
import AnimationRealPreview from "@/components/dashboard/AnimationRealPreview";
import ComponentRealPreview from "@/components/dashboard/ComponentRealPreview";
import "@/lib/editor/animations/buildora-animations.css";

const PAGE_SIZE = 24;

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
  const [compModalTab, setCompModalTab] = useState<"preview" | "code">("preview");
  const [animModalTab, setAnimModalTab] = useState<"code" | "example">("code");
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
        item.bldClassName.toLowerCase().includes(q) ||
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
              ? `Powered by the Buildora 500 Animation Library (buildora-animations.css & buildora-animations.js) — live interactive previews, exact bld-* classes, TSX code, and usage examples.`
              : `Interactive previews and copy-ready React + TypeScript + Tailwind components across ${COMPONENT_CATEGORIES.length - 1} categories.`}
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
            placeholder={isAnimTab ? "Search bld-* class, name, or #..." : "Search component or #189..."}
            className="w-full rounded-full bg-white border border-[#E5E7EB] pl-9 pr-4 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#9CA3AF]"
          />
        </div>
      </div>

      {/* Primary Catalog Switcher + Library File Downloads */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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

        {isAnimTab && (
          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href="/downloads/buildora-animations.css"
              download="buildora-animations.css"
              className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] px-3 py-1.5 text-[11px] font-medium text-[#111827]"
            >
              <Download className="w-3 h-3" />
              buildora-animations.css
            </a>
            <a
              href="/downloads/buildora-animations.js"
              download="buildora-animations.js"
              className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] px-3 py-1.5 text-[11px] font-medium text-[#111827]"
            >
              <Download className="w-3 h-3" />
              buildora-animations.js
            </a>
          </div>
        )}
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
              <div className="h-28 bg-[#F9FAFB] border-b border-[#F3F4F6] px-4 flex items-center justify-center relative overflow-hidden">
                <span className="absolute top-2 left-2.5 text-[9px] font-mono font-semibold text-[#9CA3AF]">
                  #{item.number}
                </span>
                <div className="w-full flex items-center justify-center">
                  <ComponentRealPreview item={item} />
                </div>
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
                      setCompModalTab("preview");
                    }}
                    className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2.5 cursor-pointer"
                    title="Inspect live preview & TSX"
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
                <div className="h-32 bg-[#F9FAFB] border-b border-[#F3F4F6] px-4 flex items-center justify-center relative overflow-hidden">
                  <span className="absolute top-2 left-2.5 text-[9px] font-mono font-semibold text-[#9CA3AF]">
                    #{item.number}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setReplayMap((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }))
                    }
                    title={`Replay .${item.bldClassName}`}
                    aria-label={`Replay ${item.name}`}
                    className="absolute top-2 right-2 p-1 rounded-full bg-white border border-[#E5E7EB] text-[#4B5563] hover:text-[#111827] cursor-pointer z-10"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <AnimationRealPreview item={item} replayKey={rKey} />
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
                      <span className="rounded-full bg-[#0D343E]/10 text-[#0D343E] px-2 py-0.5 text-[10px] font-mono font-medium">
                        .{item.bldClassName}
                      </span>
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
                      title="Copy applyAnimation() React example"
                    >
                      {copiedExampleId === item.id ? "Copied!" : "Example"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          `Apply Buildora animation "${item.bldName}" (class ".${item.bldClassName}" from buildora-animations.css, ${item.durationMs}ms, ${item.easing}) cleanly to the target elements with prefers-reduced-motion support.`,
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
                        setAnimModalTab("code");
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

      {/* Component Live Preview + Code Modal */}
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

            <div className="px-5 py-2 border-b border-[#E5E7EB] bg-[#FAFAFB] flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCompModalTab("preview")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  compModalTab === "preview" ? "bg-[#111827] text-white" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                Live Preview
              </button>
              <button
                type="button"
                onClick={() => setCompModalTab("code")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  compModalTab === "code" ? "bg-[#111827] text-white" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                TSX Source
              </button>
            </div>

            {compModalTab === "preview" ? (
              <div className="p-10 bg-[#F9FAFB] flex items-center justify-center min-h-[220px]">
                <div className="w-full max-w-md flex items-center justify-center">
                  <ComponentRealPreview item={activeComp} interactive />
                </div>
              </div>
            ) : (
              <pre className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 p-5 text-xs font-mono leading-relaxed">
                <code>{activeComp.code}</code>
              </pre>
            )}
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
                  .{activeAnim.bldClassName} · {activeAnim.durationMs}ms · {activeAnim.easing}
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
                      animModalTab === "code" ? activeAnim.code : activeAnim.exampleCode,
                      activeAnim.id,
                      animModalTab === "code" ? setCopiedId : setCopiedExampleId
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[#111827] text-white px-3 py-1.5 text-[11px] font-medium cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {animModalTab === "code"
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

            <div className="h-44 bg-[#F9FAFB] border-b border-[#E5E7EB] px-6 flex items-center justify-center overflow-hidden">
              <AnimationRealPreview item={activeAnim} replayKey={modalReplayKey} large />
            </div>

            <div className="px-5 py-2 border-b border-[#E5E7EB] bg-[#FAFAFB] flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAnimModalTab("code")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  animModalTab === "code" ? "bg-[#111827] text-white" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                Component Code (.{activeAnim.bldClassName})
              </button>
              <button
                type="button"
                onClick={() => setAnimModalTab("example")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  animModalTab === "example" ? "bg-[#111827] text-white" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                applyAnimation() Example
              </button>
            </div>

            <pre className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 p-5 text-xs font-mono leading-relaxed">
              <code>{animModalTab === "code" ? activeAnim.code : activeAnim.exampleCode}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
