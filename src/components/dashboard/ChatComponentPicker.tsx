"use client";

import React, { useEffect, useState } from "react";
import { Blocks, Check, Search, Sparkles, X } from "lucide-react";
import type { CatalogAssetRef } from "@/lib/architect/types";

export default function ChatComponentPicker({
  projectId,
  selected,
  onToggle,
  onClose,
}: {
  projectId: string;
  selected: CatalogAssetRef[];
  onToggle: (item: CatalogAssetRef) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<CatalogAssetRef[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/projects/${projectId}/architect`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "catalog_search", query, limit: 18 }),
        });
        if (res.ok && active) {
          const data = (await res.json()) as { items?: CatalogAssetRef[] };
          setItems(data.items ?? []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [projectId, query]);

  const selectedIds = new Set(selected.map((s) => s.id));

  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-lg p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#111827]">
          <Blocks className="w-3.5 h-3.5 text-[#0D343E]" />
          Import Buildora Components &amp; Motion
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-full hover:bg-[#F3F4F6] text-[#6B7280] cursor-pointer"
          aria-label="Close component picker"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="relative">
        <Search className="w-3 h-3 text-[#9CA3AF] absolute left-2.5 top-2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search 200 components, 500 animations, 14 templates..."
          className="w-full rounded-full border border-[#E5E7EB] bg-[#F9FAFB] pl-7 pr-3 py-1.5 text-[11px] text-[#111827] focus:outline-none focus:border-[#0D343E]"
        />
      </div>

      <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
        {loading ? (
          <p className="text-[11px] text-[#9CA3AF] text-center py-3">Searching catalog...</p>
        ) : items.length === 0 ? (
          <p className="text-[11px] text-[#9CA3AF] text-center py-3">No matching items.</p>
        ) : (
          items.map((item) => {
            const active = selectedIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggle(item)}
                className={`w-full rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 text-left border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0D343E]/10 border-[#0D343E]/30 text-[#0D343E]"
                    : "bg-white border-transparent hover:bg-[#F9FAFB] text-[#111827]"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold truncate">{item.name}</p>
                  <p className="text-[10px] text-[#6B7280] truncate">
                    {item.kind === "animation"
                      ? `.${item.bldClassName}`
                      : item.kind === "template"
                      ? `Template · ${item.category}`
                      : item.category}
                  </p>
                </div>
                <span className="shrink-0">
                  {active ? (
                    <Check className="w-3.5 h-3.5 text-[#0D343E]" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-[#9CA3AF]" />
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
