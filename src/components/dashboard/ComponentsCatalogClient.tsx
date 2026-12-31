"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  LayoutTemplate,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  INSPIRATION_SITES,
  MOTION_TEMPLATE_CATEGORIES,
  MOTION_TEMPLATES,
  type MotionTemplateCategory,
  type MotionTemplateItem,
} from "@/lib/editor/motion-templates";
import {
  MOTION_PACK_ITEMS,
  MOTION_PACK_META,
  type MotionPackId,
  type MotionPackItem,
} from "@/lib/editor/motion-packs";
import MotionTemplatePreview from "@/components/dashboard/MotionTemplatePreview";
import MotionPackLivePreview from "@/components/dashboard/MotionPackLivePreview";
import "@/lib/editor/animations/buildora-animations.css";
import "@/styles/motion-packs.css";

const PAGE_SIZE = 24;

export default function ComponentsCatalogClient() {
  const [libraryTab, setLibraryTab] = useState<"packs" | "templates">("packs");
  const [packFilter, setPackFilter] = useState<"all" | MotionPackId>("all");
  const [activePackItem, setActivePackItem] = useState<MotionPackItem | null>(null);
  const [packReplayMap, setPackReplayMap] = useState<Record<string, number>>({});
  const [category, setCategory] = useState<MotionTemplateCategory>("All");
  const [siteFilter, setSiteFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedExampleId, setCopiedExampleId] = useState<string | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [replayMap, setReplayMap] = useState<Record<string, number>>({});
  const [activeTpl, setActiveTpl] = useState<MotionTemplateItem | null>(null);
  const [modalTab, setModalTab] = useState<"code" | "example">("code");
  const [modalReplayKey, setModalReplayKey] = useState(0);

  useEffect(() => {
    if (!activeTpl && !activePackItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveTpl(null);
        setActivePackItem(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTpl, activePackItem]);

  const filteredPackItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOTION_PACK_ITEMS.filter((item) => {
      if (packFilter !== "all" && item.pack !== packFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.packName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.exportName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.includes(q))
      );
    });
  }, [packFilter, query]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set("All", MOTION_TEMPLATES.length);
    for (const item of MOTION_TEMPLATES) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, []);

  const siteCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set("all", MOTION_TEMPLATES.length);
    for (const item of MOTION_TEMPLATES) {
      map.set(item.referenceSiteId, (map.get(item.referenceSiteId) ?? 0) + 1);
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return MOTION_TEMPLATES.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (siteFilter !== "all" && item.referenceSiteId !== siteFilter) return false;
      if (!q) return true;
      return (
        String(item.number) === q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.bldClassName.toLowerCase().includes(q) ||
        item.referenceSite.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [category, siteFilter, query]);

  const shown = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visibleCount);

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
            <LayoutTemplate className="w-3.5 h-3.5 text-[#111827]" />
            {MOTION_PACK_ITEMS.length} Live Motion Pack Components · {MOTION_TEMPLATES.length} Templates
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
            Motion Packs &amp; Templates
          </h1>
          <p className="text-xs text-[#6B7280]">
            Original interactive React + CSS components inspired by{" "}
            <strong>React Bits</strong>, <strong>Magic UI</strong>, and <strong>Animate UI</strong>, plus Buildora&apos;s 500 <code>.bld-*</code> motion templates.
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
            placeholder={
              libraryTab === "packs"
                ? "Search React Bits, Magic UI, Animate UI..."
                : "Search template, bld-*, site, or #..."
            }
            className="w-full rounded-full bg-white border border-[#E5E7EB] pl-9 pr-4 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#9CA3AF]"
          />
        </div>
      </div>

      {/* Primary View Switcher: 36 Live Motion Pack Components vs 500 Motion Templates */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setLibraryTab("packs")}
          className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
            libraryTab === "packs"
              ? "bg-[#111827] text-white border-[#111827]"
              : "bg-white text-[#4B5563] border-[#E5E7EB] hover:text-[#111827]"
          }`}
        >
          React Bits · Magic UI · Animate UI ({MOTION_PACK_ITEMS.length} Live)
        </button>
        <button
          type="button"
          onClick={() => setLibraryTab("templates")}
          className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
            libraryTab === "templates"
              ? "bg-[#111827] text-white border-[#111827]"
              : "bg-white text-[#4B5563] border-[#E5E7EB] hover:text-[#111827]"
          }`}
        >
          500 Motion Templates
        </button>
      </div>

      {libraryTab === "packs" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {MOTION_PACK_META.map((meta) => {
              const active = packFilter === meta.id;
              return (
                <div
                  key={meta.id}
                  onClick={() => setPackFilter(active ? "all" : meta.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPackFilter(active ? "all" : meta.id);
                    }
                  }}
                  className={`rounded-2xl border p-4 cursor-pointer transition-all space-y-1.5 ${
                    active
                      ? "bg-[#111827] text-white border-[#111827] shadow-md"
                      : "bg-white text-[#111827] border-[#E5E7EB] hover:border-[#9CA3AF]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{meta.name}</span>
                    <a
                      href={meta.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className={`inline-flex items-center gap-1 text-[10px] font-medium underline ${
                        active ? "text-amber-300" : "text-[#0D343E]"
                      }`}
                    >
                      GitHub
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                  <p className={`text-[11px] leading-relaxed ${active ? "text-white/80" : "text-[#6B7280]"}`}>
                    {meta.tagline}
                  </p>
                  <p className={`text-[10px] ${active ? "text-white/60" : "text-[#9CA3AF]"}`}>
                    12 interactive components · {meta.license}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
            <span>
              Showing {filteredPackItems.length} of {MOTION_PACK_ITEMS.length} live interactive components
            </span>
            {packFilter !== "all" && (
              <button
                type="button"
                onClick={() => setPackFilter("all")}
                className="text-[#0D343E] font-medium underline cursor-pointer"
              >
                Show All 3 Packs
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPackItems.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div className="h-32 bg-[#F9FAFB] border-b border-[#E5E7EB] px-4 flex items-center justify-center relative overflow-hidden">
                  <MotionPackLivePreview id={item.id} replayKey={packReplayMap[item.id] ?? 0} />
                  <button
                    type="button"
                    onClick={() =>
                      setPackReplayMap((prev) => ({
                        ...prev,
                        [item.id]: (prev[item.id] ?? 0) + 1,
                      }))
                    }
                    title="Replay animation"
                    aria-label={`Replay ${item.name}`}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 border border-[#E5E7EB] text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider">
                      <span className="text-[#0D343E]">{item.packName}</span>
                      <span className="text-[#9CA3AF]">{item.category}</span>
                    </div>
                    <h3 className="text-xs font-semibold text-[#111827]">{item.name}</h3>
                    <p className="text-[11px] text-[#6B7280] leading-relaxed">{item.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => void copyText(item.code, item.id, setCopiedId)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white py-1.5 px-2.5 text-[10px] font-semibold cursor-pointer"
                    >
                      {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedId === item.id ? "Copied TSX" : "Copy TSX"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          `Import the "${item.name}" (${item.packName}-style) component as ${item.fileName} (export { ${item.exportName} }) along with src/styles/motion-packs.css and integrate it into the website.`,
                          item.id,
                          setCopiedPromptId
                        )
                      }
                      title="Copy AI Studio prompt"
                      aria-label={`Copy AI prompt for ${item.name}`}
                      className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2 cursor-pointer"
                    >
                      {copiedPromptId === item.id ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePackItem(item)}
                      title="Inspect TSX code"
                      aria-label={`Inspect ${item.name}`}
                      className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2 cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : (
      <>
      {/* Inspiration Sites Directory + Animation Library Downloads */}
      <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#111827]">
            <Globe className="w-3.5 h-3.5 text-[#0D343E]" />
            Filter by Inspiration Source &amp; Browse External Libraries
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href="/downloads/buildora-animations.css"
              download="buildora-animations.css"
              className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-[#F3F4F6] px-2.5 py-1 text-[10px] font-medium text-[#111827]"
            >
              <Download className="w-3 h-3" />
              buildora-animations.css
            </a>
            <a
              href="/downloads/buildora-animations.js"
              download="buildora-animations.js"
              className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-[#F3F4F6] px-2.5 py-1 text-[10px] font-medium text-[#111827]"
            >
              <Download className="w-3 h-3" />
              buildora-animations.js
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSiteFilter("all");
              setVisibleCount(PAGE_SIZE);
            }}
            className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              siteFilter === "all"
                ? "bg-[#111827] text-white border-[#111827]"
                : "bg-white text-[#4B5563] border-[#E5E7EB] hover:text-[#111827]"
            }`}
          >
            <span>All Sites</span>
            <span className={`text-[10px] ${siteFilter === "all" ? "text-white/75" : "text-[#9CA3AF]"}`}>
              {siteCounts.get("all") ?? 0}
            </span>
          </button>
          {INSPIRATION_SITES.map((site) => {
            const active = siteFilter === site.id;
            return (
              <div key={site.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    setSiteFilter(active ? "all" : site.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  title={site.focus}
                  className={`pl-3 pr-2 py-1 rounded-l-full text-[11px] font-medium border border-r-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? "bg-[#0D343E] text-white border-[#0D343E]"
                      : "bg-white text-[#374151] border-[#E5E7EB] hover:text-[#111827]"
                  }`}
                >
                  <span>{site.name}</span>
                  <span className={`text-[10px] ${active ? "text-white/75" : "text-[#9CA3AF]"}`}>
                    {siteCounts.get(site.id) ?? 0}
                  </span>
                </button>
                <a
                  href={site.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Open ${site.name}`}
                  aria-label={`Open ${site.name} in a new tab`}
                  className={`px-2 py-1 rounded-r-full border transition-colors inline-flex items-center ${
                    active
                      ? "bg-[#0D343E] text-white border-[#0D343E] hover:bg-[#134A58]"
                      : "bg-[#F9FAFB] text-[#4B5563] border-[#E5E7EB] hover:text-[#0D343E]"
                  }`}
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            );
          })}
        </div>
      </div>

      {/* 25 Motion Categories Filter Strip */}
      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
        {MOTION_TEMPLATE_CATEGORIES.map((cat) => {
          const active = category === cat;
          const count = categoryCounts.get(cat) ?? 0;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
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
          Showing {Math.min(visibleCount, filtered.length)} of {filtered.length} motion template(s)
        </span>
        {(category !== "All" || siteFilter !== "all" || query.trim()) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
              setSiteFilter("all");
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
          <p className="text-sm font-semibold text-[#111827]">No matching motion templates</p>
          <p className="text-xs text-[#6B7280]">Try a different keyword, site, or reset filters.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
              setSiteFilter("all");
              setVisibleCount(PAGE_SIZE);
            }}
            className="rounded-full bg-[#111827] text-white px-4 py-1.5 text-xs font-medium cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((item) => {
            const rKey = replayMap[item.id] ?? 0;
            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden flex flex-col hover:shadow-md transition-all"
              >
                <div className="h-36 bg-[#F9FAFB] border-b border-[#F3F4F6] px-4 flex items-center justify-center relative overflow-hidden">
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
                  <MotionTemplatePreview item={item} replayKey={rKey} />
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
                      <a
                        href={item.referenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#374151] px-2 py-0.5 text-[10px] font-medium"
                      >
                        {item.referenceSite}
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-[#F3F4F6]">
                    <button
                      type="button"
                      onClick={() => void copyText(item.code, item.id, setCopiedId)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white py-1.5 px-2.5 text-[11px] font-medium cursor-pointer"
                    >
                      {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedId === item.id ? "Copied" : "Copy TSX"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText(item.exampleCode, item.id, setCopiedExampleId)}
                      className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2.5 text-[11px] font-medium cursor-pointer"
                      title="Copy applyAnimation() example"
                    >
                      {copiedExampleId === item.id ? "Copied!" : "Example"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          `Import the "${item.name}" motion template (#${item.number} · ${item.category}) as ${item.fileName} using Buildora class ".${item.bldClassName}" from src/styles/buildora-animations.css (${item.durationMs}ms, ${item.easing}) with prefers-reduced-motion support.`,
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
                        setActiveTpl(item);
                        setModalTab("code");
                        setModalReplayKey((k) => k + 1);
                      }}
                      className="inline-flex items-center justify-center rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#111827] py-1.5 px-2 cursor-pointer"
                      title="Inspect template preview & TSX"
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
      </>
      )}

      {/* Motion Pack Code Preview Modal */}
      {activePackItem && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setActivePackItem(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88dvh] rounded-3xl bg-white border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  {activePackItem.packName} · {activePackItem.category}
                </p>
                <h3 className="text-sm font-semibold text-[#111827] truncate">
                  {activePackItem.name}
                </h3>
                <p className="text-[11px] font-mono text-[#6B7280] truncate">
                  {activePackItem.fileName} (export {activePackItem.exportName})
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={activePackItem.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#0D343E]/25 bg-[#0D343E]/5 px-3 py-1.5 text-[11px] font-semibold text-[#0D343E]"
                >
                  Repo
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => void copyText(activePackItem.code, activePackItem.id, setCopiedId)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#111827] text-white px-3 py-1.5 text-[11px] font-medium cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {copiedId === activePackItem.id ? "Copied" : "Copy TSX"}
                </button>
                <button
                  type="button"
                  onClick={() => setActivePackItem(null)}
                  aria-label="Close component preview"
                  className="p-1.5 rounded-full border border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#4B5563] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="h-44 bg-[#F9FAFB] border-b border-[#E5E7EB] px-6 flex items-center justify-center overflow-hidden">
              <MotionPackLivePreview id={activePackItem.id} replayKey={packReplayMap[activePackItem.id] ?? 0} />
            </div>
            <pre className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 p-5 text-xs font-mono leading-relaxed">
              <code>{activePackItem.code}</code>
            </pre>
          </div>
        </div>
      )}

      {/* Motion Template Live Preview + Code & Example Modal */}
      {activeTpl && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setActiveTpl(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88dvh] rounded-3xl bg-white border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  #{activeTpl.number} · {activeTpl.category} · {activeTpl.referenceSite}
                </p>
                <h3 className="text-sm font-semibold text-[#111827] truncate">
                  {activeTpl.name}
                </h3>
                <p className="text-[11px] font-mono text-[#6B7280] truncate">
                  .{activeTpl.bldClassName} · {activeTpl.durationMs}ms · {activeTpl.easing}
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
                <a
                  href={activeTpl.referenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#0D343E]/25 bg-[#0D343E]/5 hover:bg-[#0D343E]/10 text-[#0D343E] px-3 py-1.5 text-[11px] font-semibold"
                >
                  {activeTpl.referenceSite}
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      modalTab === "code" ? activeTpl.code : activeTpl.exampleCode,
                      activeTpl.id,
                      modalTab === "code" ? setCopiedId : setCopiedExampleId
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[#111827] text-white px-3 py-1.5 text-[11px] font-medium cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {modalTab === "code"
                    ? copiedId === activeTpl.id
                      ? "Copied"
                      : "Copy TSX"
                    : copiedExampleId === activeTpl.id
                    ? "Copied"
                    : "Copy Example"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTpl(null)}
                  aria-label="Close motion template preview"
                  className="p-1.5 rounded-full border border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#4B5563] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="h-48 bg-[#F9FAFB] border-b border-[#E5E7EB] px-6 flex items-center justify-center overflow-hidden">
              <MotionTemplatePreview item={activeTpl} replayKey={modalReplayKey} large />
            </div>

            <div className="px-5 py-2 border-b border-[#E5E7EB] bg-[#FAFAFB] flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setModalTab("code")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  modalTab === "code" ? "bg-[#111827] text-white" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                Template TSX (.{activeTpl.bldClassName})
              </button>
              <button
                type="button"
                onClick={() => setModalTab("example")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  modalTab === "example" ? "bg-[#111827] text-white" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                applyAnimation() Example
              </button>
            </div>

            <pre className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 p-5 text-xs font-mono leading-relaxed">
              <code>{modalTab === "code" ? activeTpl.code : activeTpl.exampleCode}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
