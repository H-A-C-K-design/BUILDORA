"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Blocks,
  Check,
  Code2,
  Copy,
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

function MiniPreview({ id }: { id: string }) {
  switch (id) {
    case "glass-navbar":
      return (
        <div className="w-full rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center justify-between text-[10px]">
          <span className="font-bold text-[#111827]">Buildora</span>
          <div className="flex items-center gap-2 text-[#6B7280]">
            <span>Features</span>
            <span>Pricing</span>
          </div>
          <span className="rounded-full bg-[#111827] text-white px-2 py-0.5 text-[9px] font-medium">
            Start
          </span>
        </div>
      );
    case "split-hero":
      return (
        <div className="w-full grid grid-cols-12 gap-2 items-center">
          <div className="col-span-7 space-y-1.5">
            <div className="h-2 w-14 rounded-full bg-teal-100" />
            <div className="h-3 w-full rounded bg-[#111827]" />
            <div className="h-2 w-4/5 rounded bg-[#D1D5DB]" />
            <div className="flex gap-1.5 pt-1">
              <div className="h-4 w-12 rounded-full bg-[#111827]" />
              <div className="h-4 w-10 rounded-full border border-[#D1D5DB] bg-white" />
            </div>
          </div>
          <div className="col-span-5 rounded-xl bg-[#111827] p-2 space-y-1.5">
            <div className="h-1.5 w-8 rounded bg-emerald-400" />
            <div className="grid grid-cols-2 gap-1">
              <div className="h-6 rounded bg-white/10" />
              <div className="h-6 rounded bg-white/10" />
            </div>
          </div>
        </div>
      );
    case "kpi-bento-grid":
      return (
        <div className="w-full grid grid-cols-4 gap-1.5">
          {["24k", "6.4%", "142ms", "98"].map((val) => (
            <div key={val} className="rounded-lg bg-white border border-[#E5E7EB] p-1.5 space-y-1">
              <div className="h-1.5 w-6 rounded bg-[#E5E7EB]" />
              <div className="text-[10px] font-bold text-[#111827] tabular-nums">{val}</div>
            </div>
          ))}
        </div>
      );
    case "scroll-reveal":
      return (
        <div className="w-full flex items-center justify-center gap-2">
          <div className="h-10 w-10 rounded-xl bg-[#E5E7EB]/60 translate-y-2" />
          <div className="h-10 w-10 rounded-xl bg-[#111827]/40 translate-y-1" />
          <div className="h-10 w-10 rounded-xl bg-[#111827] shadow-sm" />
        </div>
      );
    case "pricing-switcher":
      return (
        <div className="w-full space-y-2">
          <div className="mx-auto w-20 h-3 rounded-full bg-white border border-[#E5E7EB] flex p-0.5">
            <div className="flex-1 rounded-full bg-[#111827]" />
            <div className="flex-1" />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div className="h-10 rounded-lg bg-white border border-[#E5E7EB]" />
            <div className="h-10 rounded-lg bg-[#111827]" />
            <div className="h-10 rounded-lg bg-white border border-[#E5E7EB]" />
          </div>
        </div>
      );
    case "auth-card":
      return (
        <div className="w-36 mx-auto rounded-xl bg-white border border-[#E5E7EB] p-2.5 space-y-1.5">
          <div className="h-2 w-10 rounded bg-[#111827]" />
          <div className="h-3.5 w-full rounded bg-[#F3F4F6] border border-[#E5E7EB]" />
          <div className="h-3.5 w-full rounded bg-[#F3F4F6] border border-[#E5E7EB]" />
          <div className="h-4 w-full rounded-full bg-[#111827]" />
        </div>
      );
    case "filterable-table":
      return (
        <div className="w-full rounded-xl bg-white border border-[#E5E7EB] p-2 space-y-1.5">
          <div className="flex justify-between gap-2">
            <div className="h-3 w-20 rounded-full bg-[#F3F4F6]" />
            <div className="flex gap-1">
              <div className="h-3 w-7 rounded-full bg-[#111827]" />
              <div className="h-3 w-7 rounded-full bg-[#F3F4F6]" />
            </div>
          </div>
          <div className="h-2 w-full rounded bg-[#F3F4F6]" />
          <div className="h-2 w-5/6 rounded bg-[#F3F4F6]" />
        </div>
      );
    case "faq-accordion":
      return (
        <div className="w-full rounded-xl bg-white border border-[#E5E7EB] divide-y divide-[#F3F4F6] p-1">
          <div className="p-1.5 space-y-1">
            <div className="h-2 w-3/4 rounded bg-[#111827]" />
            <div className="h-1.5 w-full rounded bg-[#D1D5DB]" />
          </div>
          <div className="p-1.5">
            <div className="h-2 w-2/3 rounded bg-[#9CA3AF]" />
          </div>
        </div>
      );
    default:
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
}

export default function ComponentsCatalogClient() {
  const [category, setCategory] = useState<ComponentCategory>("All");
  const [query, setQuery] = useState("");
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMPONENT_CATALOG.filter((item) => {
      const catMatch = category === "All" || item.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const handleCopyCode = async (item: CatalogComponentItem) => {
    await navigator.clipboard.writeText(item.code).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
  };

  const handleCopyPrompt = async (item: CatalogComponentItem) => {
    const promptText = `Add the "${item.name}" component (${item.fileName}) to my website and integrate it cleanly into src/App.tsx while preserving the existing design system and sections.`;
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
            Reusable UI Blocks
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
            Components
          </h1>
          <p className="text-xs text-[#6B7280]">
            Copy production-ready React + Tailwind + lucide-react building blocks or paste their prompt into AI Studio.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search components..."
            className="w-full rounded-full bg-white border border-[#E5E7EB] pl-9 pr-4 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#9CA3AF]"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {COMPONENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              category === cat
                ? "bg-[#111827] text-white border-[#111827]"
                : "bg-white text-[#4B5563] border-[#E5E7EB] hover:text-[#111827]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E5E7EB] p-10 text-center space-y-2.5">
          <p className="text-sm font-semibold text-[#111827]">No matching components</p>
          <p className="text-xs text-[#6B7280]">Try a different search keyword or reset the category filter.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
            }}
            className="rounded-full bg-[#111827] text-white px-4 py-1.5 text-xs font-medium cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden flex flex-col hover:shadow-md transition-all"
            >
              <div className="h-28 bg-[#F9FAFB] border-b border-[#F3F4F6] px-4 flex items-center justify-center">
                <MiniPreview id={item.id} />
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">
                      {item.category}
                    </span>
                    <span className="text-[10px] font-mono text-[#9CA3AF] truncate">
                      {item.fileName.split("/").pop()}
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
                <h3 className="text-sm font-semibold text-[#111827] truncate">
                  {activeItem.name}
                </h3>
                <p className="text-[11px] font-mono text-[#6B7280]">{activeItem.fileName}</p>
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
