"use client";

import React, { useMemo, useState } from "react";
import { Search, Lock, Unlock, FileCode2, Regex, CaseSensitive } from "lucide-react";
import {
  isFileLocked,
  searchWorkspaceFiles,
  type WorkspaceSearchMatch,
} from "@/lib/workbench/bolt-features";

interface SearchFile {
  path: string;
  content: string;
}

interface WorkbenchSearchPanelProps {
  files: SearchFile[];
  lockedPaths: string[];
  onToggleLock: (filePath: string) => void;
  onJumpToMatch: (filePath: string, line: number) => void;
}

export default function WorkbenchSearchPanel({
  files,
  lockedPaths,
  onToggleLock,
  onJumpToMatch,
}: WorkbenchSearchPanelProps) {
  const [query, setQuery] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);

  const searchResult = useMemo(
    () =>
      searchWorkspaceFiles(files, query, {
        caseSensitive,
        useRegex,
        maxResults: 150,
      }),
    [files, query, caseSensitive, useRegex]
  );

  const groupedMatches = useMemo(() => {
    const map = new Map<string, WorkspaceSearchMatch[]>();
    for (const m of searchResult.matches) {
      const list = map.get(m.path) ?? [];
      list.push(m);
      map.set(m.path, list);
    }
    return Array.from(map.entries());
  }, [searchResult.matches]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-white text-xs">
      <div className="p-3 border-b border-[#E5E7EB] bg-[#FAFAFB] space-y-2">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search across all project files (text or regex)..."
              className="w-full rounded-full bg-white border border-[#E5E7EB] pl-8 pr-3 py-1.5 text-xs font-mono text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0D343E]/15"
            />
          </div>
          <button
            type="button"
            onClick={() => setCaseSensitive((v) => !v)}
            className={`p-2 rounded-full border cursor-pointer ${
              caseSensitive
                ? "bg-[#111827] text-white border-[#111827]"
                : "bg-white text-[#4B5563] border-[#E5E7EB]"
            }`}
            title="Toggle case-sensitive search"
            aria-label="Toggle case-sensitive search"
          >
            <CaseSensitive className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setUseRegex((v) => !v)}
            className={`p-2 rounded-full border cursor-pointer ${
              useRegex
                ? "bg-[#111827] text-white border-[#111827]"
                : "bg-white text-[#4B5563] border-[#E5E7EB]"
            }`}
            title="Toggle regular expression search"
            aria-label="Toggle regular expression search"
          >
            <Regex className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between text-[10.5px] text-[#6B7280]">
          <span>
            {searchResult.error
              ? `Invalid pattern: ${searchResult.error}`
              : query.trim()
              ? `${searchResult.matches.length}${searchResult.truncated ? "+" : ""} match(es) across ${searchResult.filesMatched} file(s)`
              : `Ready to search ${files.length} project file(s)`}
          </span>
          {lockedPaths.length > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
              <Lock className="w-3 h-3" />
              {lockedPaths.length} locked
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {!query.trim() ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-[#374151]">
              Workspace File Locks &amp; Protection ({files.length})
            </p>
            <p className="text-[10.5px] text-[#6B7280] mb-2">
              Lock any file to prevent AI builds or auto-repair passes from overwriting or deleting it.
            </p>
            <div className="rounded-2xl border border-[#E5E7EB] divide-y divide-[#F3F4F6]">
              {files.map((f) => {
                const locked = isFileLocked(f.path, lockedPaths);
                return (
                  <div
                    key={f.path}
                    className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#FAFAFB]"
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToMatch(f.path, 1)}
                      className="flex items-center gap-1.5 min-w-0 font-mono text-[11px] text-[#111827] hover:underline cursor-pointer text-left"
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#6B7280]" />
                      <span className="truncate">{f.path}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleLock(f.path)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium cursor-pointer shrink-0 border ${
                        locked
                          ? "bg-amber-50 border-amber-200 text-amber-800"
                          : "bg-white border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]"
                      }`}
                    >
                      {locked ? (
                        <>
                          <Lock className="w-2.5 h-2.5" /> Locked
                        </>
                      ) : (
                        <>
                          <Unlock className="w-2.5 h-2.5" /> Lock
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : groupedMatches.length === 0 ? (
          <div className="py-10 text-center text-[#6B7280]">
            No matches found for <span className="font-mono text-[#111827]">&ldquo;{query}&rdquo;</span>.
          </div>
        ) : (
          groupedMatches.map(([filePath, fileMatches]) => {
            const locked = isFileLocked(filePath, lockedPaths);
            return (
              <div key={filePath} className="rounded-2xl border border-[#E5E7EB] overflow-hidden">
                <div className="px-3 py-1.5 bg-[#FAFAFB] border-b border-[#E5E7EB] flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="flex items-center gap-1.5 min-w-0 text-[#111827] font-semibold">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#6B7280]" />
                    <span className="truncate">{filePath}</span>
                    <span className="text-[10px] font-normal text-[#6B7280]">
                      ({fileMatches.length})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleLock(filePath)}
                    title={locked ? "Unlock file" : "Lock file"}
                    className={`p-1 rounded-full cursor-pointer ${
                      locked ? "text-amber-600" : "text-[#9CA3AF] hover:text-[#111827]"
                    }`}
                  >
                    {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                </div>
                <div className="divide-y divide-[#F3F4F6]">
                  {fileMatches.map((m, idx) => (
                    <button
                      key={`${m.path}:${m.line}:${idx}`}
                      type="button"
                      onClick={() => onJumpToMatch(m.path, m.line)}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#F9FAFB] flex items-start gap-2 font-mono text-[10.5px] cursor-pointer"
                    >
                      <span className="text-[#0D343E] font-semibold shrink-0 w-10">
                        L{m.line}
                      </span>
                      <span className="text-[#374151] truncate">{m.preview}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
