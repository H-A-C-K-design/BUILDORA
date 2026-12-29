"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Blocks,
  Check,
  Code2,
  Copy,
  Layers,
  Palette,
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

const PAGE_SIZE = 24;

function MiniPreview({ item }: { item: CatalogComponentItem }) {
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

export default function ComponentsCatalogClient() {
  const [category, setCategory] = useState<ComponentCategory>("All");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<CatalogComponentItem | null>(null);

  useEffect(() => {
    if (!activeItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeItem]);

  const countsByCategory = useMemo(() => {
    const map = new Map<string, number>();
    map.set("All", COMPONENT_CATALOG.length);
    for (const item of COMPONENT_CATALOG) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return COMPONENT_CATALOG.filter((item) => {
      const catMatch = category === "All" || item.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        String(item.number) === q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const displayed = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - displayed.length);

  const handleCopyCode = async (item: CatalogComponentItem) => {
    await navigator.clipboard.writeText(item.code).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
  };

  const handleCopyPrompt = async (item: CatalogComponentItem) => {
    const promptText = `Add the "${item.name}" (#${item.number} · ${item.category}) component as ${item.fileName} and integrate it cleanly into src/App.tsx while preserving the existing design system, accessibility, and responsive layout.`;
    await navigator.clipboard.writeText(promptText).catch(() => {});
    setCopiedPromptId(item.id);
    setTimeout(() => setCopiedPromptId((prev) => (prev === item.id ? null : prev)), 1800);
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E7EB] pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] flex items-center gap-1.5">
            <Blocks className="w-3.5 h-3.5 text-[#111827]" />
            {COMPONENT_CATALOG.length} Components · {COMPONENT_CATEGORIES.length - 1} Categories
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
            Navigation &amp; UI Editing Components
          </h1>
          <p className="text-xs text-[#6B7280]">
            Browse all {COMPONENT_CATALOG.length} ready-to-use React + TypeScript + Tailwind components. Copy TSX or send any component prompt to AI Studio.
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
            placeholder="Search by name, category, or #..."
            className="w-full rounded-full bg-white border border-[#E5E7EB] pl-9 pr-4 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#9CA3AF]"
          />
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
        {COMPONENT_CATEGORIES.map((cat) => {
          const count = countsByCategory.get(cat) ?? 0;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setVisibleCount(PAGE_SIZE);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                category === cat
                  ? "bg-[#111827] text-white border-[#111827]"
                  : "bg-white text-[#4B5563] border-[#E5E7EB] hover:text-[#111827]"
              }`}
            >
              <span>{cat}</span>
              <span className={`text-[10px] ${category === cat ? "text-white/75" : "text-[#9CA3AF]"}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
        <span>
          Showing {displayed.length} of {filtered.length} component(s)
          {category !== "All" ? ` in ${category}` : ""}
        </span>
        {(category !== "All" || query.trim()) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
              setVisibleCount(PAGE_SIZE);
            }}
            className="underline hover:text-[#111827] cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E5E7EB] p-10 text-center space-y-2.5">
          <p className="text-sm font-semibold text-[#111827]">No matching components</p>
          <p className="text-xs text-[#6B7280]">Try a different keyword, number (e.g. #189), or reset the category filter.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
              setVisibleCount(PAGE_SIZE);
            }}
            className="rounded-full bg-[#111827] text-white px-4 py-1.5 text-xs font-medium cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayed.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden flex flex-col hover:shadow-md transition-all"
              >
                <div className="h-24 bg-[#F9FAFB] border-b border-[#F3F4F6] px-4 flex items-center justify-center relative">
                  <span className="absolute top-2 left-2.5 text-[9px] font-mono font-semibold text-[#9CA3AF]">
                    #{item.number}
                  </span>
                  <MiniPreview item={item} />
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
                      onClick={() => void handleCopyCode(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white py-1.5 px-3 text-[11px] font-medium cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3 h-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy TSX
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt(item)}
                      className="inline-flex items-center justify-center gap-1 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2.5 text-[11px] font-medium cursor-pointer"
                      title="Copy AI Studio prompt for this component"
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
                      onClick={() => setActiveItem(item)}
                      className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2.5 text-[11px] font-medium cursor-pointer"
                      title="Inspect TSX source"
                      aria-label={`View source code for ${item.name}`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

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
        </>
      )}

      {activeItem && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setActiveItem(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[85dvh] rounded-3xl bg-white border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  #{activeItem.number} · {activeItem.category}
                </p>
                <h3 className="text-sm font-semibold text-[#111827] truncate">
                  {activeItem.name}
                </h3>
                <p className="text-[11px] font-mono text-[#6B7280]">
                  {activeItem.fileName} · {activeItem.code.split("\n").length} lines
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyCode(activeItem)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#111827] text-white px-3 py-1.5 text-[11px] font-medium cursor-pointer"
                >
                  {copiedId === activeItem.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedId === activeItem.id ? "Copied" : "Copy TSX"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  aria-label="Close code preview"
                  className="p-1.5 rounded-full border border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#4B5563] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 p-5 text-xs font-mono leading-relaxed">
              <code>{activeItem.code}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
