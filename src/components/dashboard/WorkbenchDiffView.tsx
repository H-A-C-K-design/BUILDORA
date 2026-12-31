"use client";

import React, { useEffect, useMemo, useState } from "react";
import { GitCompareArrows, Lock, Unlock, RefreshCw, FileCode2 } from "lucide-react";
import { computeLineDiff, isFileLocked } from "@/lib/workbench/bolt-features";

interface DiffFile {
  path: string;
  content: string;
  language?: string;
}

interface VersionSnapshot {
  id: string;
  version_number: number;
  label: string;
  commit_message: string;
  created_at: string;
  files_snapshot: Array<{ path: string; language: string; content: string }>;
}

interface WorkbenchDiffViewProps {
  projectId: string;
  files: DiffFile[];
  activeFilePath?: string;
  lockedPaths: string[];
  onToggleLock: (filePath: string) => void;
  onSelectFile?: (filePath: string) => void;
}

export default function WorkbenchDiffView({
  projectId,
  files,
  activeFilePath,
  lockedPaths,
  onToggleLock,
  onSelectFile,
}: WorkbenchDiffViewProps) {
  const [versions, setVersions] = useState<VersionSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string>("");
  const [selectedPath, setSelectedPath] = useState<string>(activeFilePath || "");
  const [onlyChanged, setOnlyChanged] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/projects/${projectId}/versions`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Unable to load version snapshots.");
        return (await res.json()) as { versions?: VersionSnapshot[] };
      })
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data.versions) ? data.versions : [];
        setVersions(list);
        setSelectedVersionId((prev) =>
          prev && list.some((v) => v.id === prev) ? prev : list[0]?.id ?? ""
        );
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load snapshots.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, reloadNonce]);

  const baseVersion = useMemo(
    () => versions.find((v) => v.id === selectedVersionId) ?? versions[0] ?? null,
    [versions, selectedVersionId]
  );

  const fileDiffSummaries = useMemo(() => {
    const baseMap = new Map<string, string>();
    for (const bf of baseVersion?.files_snapshot ?? []) {
      baseMap.set(bf.path, bf.content);
    }
    const currMap = new Map<string, string>();
    for (const cf of files) {
      currMap.set(cf.path, cf.content);
    }
    const allPaths = Array.from(new Set([...baseMap.keys(), ...currMap.keys()])).sort((a, b) =>
      a.localeCompare(b)
    );
    return allPaths.map((filePath) => {
      const oldContent = baseMap.get(filePath) ?? "";
      const newContent = currMap.get(filePath) ?? "";
      const diff = computeLineDiff(oldContent, newContent);
      const status: "added" | "deleted" | "modified" | "unchanged" =
        !baseMap.has(filePath)
          ? "added"
          : !currMap.has(filePath)
          ? "deleted"
          : diff.hasChanges
          ? "modified"
          : "unchanged";
      return {
        path: filePath,
        status,
        addedCount: diff.addedCount,
        removedCount: diff.removedCount,
        hasChanges: diff.hasChanges,
        diff,
      };
    });
  }, [baseVersion, files]);

  const visibleEntries = useMemo(
    () =>
      onlyChanged ? fileDiffSummaries.filter((e) => e.status !== "unchanged") : fileDiffSummaries,
    [fileDiffSummaries, onlyChanged]
  );

  const effectiveSelectedPath = useMemo(() => {
    if (selectedPath && visibleEntries.some((e) => e.path === selectedPath)) {
      return selectedPath;
    }
    if (activeFilePath && visibleEntries.some((e) => e.path === activeFilePath)) {
      return activeFilePath;
    }
    return visibleEntries[0]?.path ?? fileDiffSummaries[0]?.path ?? "";
  }, [selectedPath, activeFilePath, visibleEntries, fileDiffSummaries]);

  const activeEntry = useMemo(
    () => fileDiffSummaries.find((e) => e.path === effectiveSelectedPath) ?? null,
    [fileDiffSummaries, effectiveSelectedPath]
  );

  const changedCount = useMemo(
    () => fileDiffSummaries.filter((e) => e.status !== "unchanged").length,
    [fileDiffSummaries]
  );

  return (
    <div className="flex flex-col h-full min-h-0 bg-white text-xs">
      <div className="px-3.5 py-2.5 border-b border-[#E5E7EB] bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <GitCompareArrows className="w-3.5 h-3.5 text-[#0D343E] shrink-0" />
          <span className="font-semibold text-[#111827] truncate">
            Diff Viewer ({changedCount} changed)
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {versions.length > 0 && (
            <select
              value={selectedVersionId}
              onChange={(e) => setSelectedVersionId(e.target.value)}
              className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-mono text-[#111827] max-w-[200px] truncate"
              aria-label="Compare against snapshot version"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.version_number} · {v.label}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setOnlyChanged((v) => !v)}
            className={`rounded-full px-2.5 py-1 text-[10px] font-medium border cursor-pointer ${
              onlyChanged
                ? "bg-[#111827] text-white border-[#111827]"
                : "bg-white text-[#4B5563] border-[#E5E7EB]"
            }`}
          >
            {onlyChanged ? "Changed Only" : "All Files"}
          </button>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadNonce((n) => n + 1);
            }}
            className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer"
            title="Refresh diff snapshots"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="m-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
          {error}
        </div>
      )}

      {!loading && versions.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center text-[#6B7280]">
          <div className="max-w-xs space-y-1.5">
            <GitCompareArrows className="w-6 h-6 mx-auto text-[#9CA3AF]" />
            <p className="font-semibold text-[#111827]">No version snapshot yet</p>
            <p className="text-[11px] leading-relaxed">
              Run an AI Build or create a save point to inspect line-by-line diffs against earlier versions.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-12 flex-1 min-h-0">
          <div className="col-span-4 border-r border-[#E5E7EB] bg-[#FAFAFB] overflow-y-auto p-1.5 space-y-0.5">
            {visibleEntries.length === 0 ? (
              <p className="p-3 text-[11px] text-[#6B7280]">
                {onlyChanged
                  ? "Workspace matches this snapshot with 0 differences."
                  : "No files in comparison."}
              </p>
            ) : (
              visibleEntries.map((entry) => {
                const locked = isFileLocked(entry.path, lockedPaths);
                const active = entry.path === effectiveSelectedPath;
                return (
                  <div
                    key={entry.path}
                    onClick={() => setSelectedPath(entry.path)}
                    className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl cursor-pointer font-mono text-[10.5px] ${
                      active ? "bg-[#111827] text-white" : "hover:bg-white text-[#374151]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <FileCode2 className="w-3 h-3 shrink-0 opacity-70" />
                        <span className="truncate">{entry.path}</span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[9.5px]">
                        <span
                          className={
                            entry.status === "added"
                              ? "text-emerald-400"
                              : entry.status === "deleted"
                              ? "text-rose-400"
                              : entry.status === "modified"
                              ? "text-amber-400"
                              : "opacity-60"
                          }
                        >
                          {entry.status}
                        </span>
                        {entry.addedCount > 0 && (
                          <span className={active ? "text-emerald-300" : "text-emerald-700"}>
                            +{entry.addedCount}
                          </span>
                        )}
                        {entry.removedCount > 0 && (
                          <span className={active ? "text-rose-300" : "text-rose-700"}>
                            -{entry.removedCount}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLock(entry.path);
                      }}
                      title={
                        locked
                          ? "Unlock file so AI can modify it"
                          : "Lock file to protect from AI overwrites"
                      }
                      className={`p-1 rounded-full cursor-pointer shrink-0 ${
                        locked
                          ? "text-amber-400"
                          : active
                          ? "text-white/60 hover:text-white"
                          : "text-[#9CA3AF] hover:text-[#111827]"
                      }`}
                    >
                      {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="col-span-8 flex flex-col min-h-0 bg-[#0F172A] text-[#E2E8F0]">
            {activeEntry ? (
              <>
                <div className="px-3 py-1.5 bg-[#111827] border-b border-white/10 flex items-center justify-between gap-2 text-[10.5px] font-mono">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate">{activeEntry.path}</span>
                    <span className="text-emerald-400">+{activeEntry.addedCount}</span>
                    <span className="text-rose-400">-{activeEntry.removedCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onSelectFile && (
                      <button
                        type="button"
                        onClick={() => onSelectFile(activeEntry.path)}
                        className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-0.5 text-[10px] font-sans cursor-pointer"
                      >
                        Open File
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleLock(activeEntry.path)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-sans cursor-pointer ${
                        isFileLocked(activeEntry.path, lockedPaths)
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-white/10 hover:bg-white/20 text-white"
                      }`}
                    >
                      {isFileLocked(activeEntry.path, lockedPaths) ? (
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
                </div>
                {activeEntry.diff.truncated && (
                  <div className="px-3 py-1 bg-amber-900/40 text-amber-200 text-[10px]">
                    Large diff fallback used — showing block replacement.
                  </div>
                )}
                <div className="flex-1 overflow-auto font-mono text-[11px] leading-5">
                  {activeEntry.diff.lines.map((line, idx) => (
                    <div
                      key={idx}
                      className={`flex min-w-max ${
                        line.type === "added"
                          ? "bg-emerald-500/15 text-emerald-200"
                          : line.type === "removed"
                          ? "bg-rose-500/15 text-rose-200"
                          : "text-slate-300"
                      }`}
                    >
                      <span className="w-10 px-2 text-right select-none text-slate-500 shrink-0 border-r border-white/5">
                        {line.oldLine ?? ""}
                      </span>
                      <span className="w-10 px-2 text-right select-none text-slate-500 shrink-0 border-r border-white/5">
                        {line.newLine ?? ""}
                      </span>
                      <span className="w-5 text-center select-none shrink-0 font-bold">
                        {line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}
                      </span>
                      <span className="pr-4 whitespace-pre">{line.text || " "}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-400 text-[11px]">
                Select a file on the left to inspect its diff.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
