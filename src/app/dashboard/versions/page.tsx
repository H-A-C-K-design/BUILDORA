"use client";

import React, { useEffect, useState, useCallback } from "react";
import { History, Save, RotateCcw, GitCompare } from "lucide-react";

interface SnapshotFile {
  path: string;
  language: string;
  content: string;
}

interface VersionRecord {
  id: string;
  version_number: number;
  label: string;
  commit_message: string;
  snapshot_type: string;
  files_snapshot: SnapshotFile[];
  file_count: number;
  created_at: string;
}

export default function VersionHistoryPage() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState("");
  const [versions, setVersions] = useState<VersionRecord[]>([]);
  const [label, setLabel] = useState("");
  const [commitMsg, setCommitMsg] = useState("");
  const [compareLeftId, setCompareLeftId] = useState("");
  const [compareRightId, setCompareRightId] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadVersions = useCallback(async (pid: string) => {
    if (!pid) return;
    const res = await fetch(`/api/projects/${pid}/versions`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const list: VersionRecord[] = data.versions ?? [];
      setVersions(list);
      if (list[0]) setCompareRightId(list[0].id);
      if (list[1]) setCompareLeftId(list[1].id);
      else if (list[0]) setCompareLeftId(list[0].id);
    }
  }, []);

  useEffect(() => {
    fetch("/api/projects", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = d.projects ?? [];
        setProjects(list);
        if (list[0]?.id) setProjectId(list[0].id);
      });
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadVersions(projectId);
    });
    return () => {
      active = false;
    };
  }, [projectId, loadVersions]);

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setStatusMsg(null);
    const res = await fetch(`/api/projects/${projectId}/versions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "snapshot",
        label: label.trim() || "Manual Save Point",
        commitMessage: commitMsg.trim(),
      }),
    });
    if (res.ok) {
      setLabel("");
      setCommitMsg("");
      setStatusMsg("Manual snapshot saved to Cloud Firestore.");
      await loadVersions(projectId);
    }
  };

  const handleRestore = async (versionId: string, num: number) => {
    if (
      !window.confirm(
        `Restore v${num}? Current files will be safely preserved in a new pre-restore backup snapshot first.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/projects/${projectId}/versions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "restore", versionId }),
    });
    if (res.ok) {
      const d = await res.json();
      setStatusMsg(
        `Restored v${d.restoredVersion}. Automatic backup preserved as v${d.backupVersion}.`
      );
      await loadVersions(projectId);
    }
  };

  const leftVer = versions.find((v) => v.id === compareLeftId);
  const rightVer = versions.find((v) => v.id === compareRightId);

  const allDiffPaths = Array.from(
    new Set([
      ...(leftVer?.files_snapshot ?? []).map((f) => f.path),
      ...(rightVer?.files_snapshot ?? []).map((f) => f.path),
    ])
  ).sort();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/15 pb-5">
        <div>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / RECOVERABLE SNAPSHOTS &amp; FILE DIFFS
          </p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
            VERSION HISTORY
          </h1>
        </div>
        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="bg-[#F6F4EF] border border-[#141414]/20 px-3 py-2 text-xs font-medium"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {statusMsg && (
        <div className="p-3 border border-[#0D343E] bg-[#0D343E]/10 text-xs font-mono text-[#0D343E]">
          {statusMsg}
        </div>
      )}

      {/* Save Point Creator */}
      <form
        onSubmit={handleSaveSnapshot}
        className="bg-[#F6F4EF] border border-[#141414]/15 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3 space-y-1">
          <label className="block font-mono-label text-[10px] uppercase">Save Point Label</label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Pre-refactor checkpoint"
            className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
          />
        </div>
        <div className="md:col-span-6 space-y-1">
          <label className="block font-mono-label text-[10px] uppercase">Commit Description</label>
          <input
            type="text"
            value={commitMsg}
            onChange={(e) => setCommitMsg(e.target.value)}
            placeholder="Describe what changed in this milestone..."
            className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs"
          />
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={!projectId}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#6F0D10] text-white py-2.5 px-4 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Create Save Point
          </button>
        </div>
      </form>

      {/* Versions List + Diff Compare */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#F6F4EF] border border-[#141414]/15">
          <div className="px-5 py-4 border-b border-[#141414]/12 flex items-center gap-2">
            <History className="w-4 h-4 text-[#6F0D10]" />
            <h2 className="font-display text-2xl font-bold uppercase">
              SNAPSHOTS ({versions.length})
            </h2>
          </div>

          {versions.length === 0 ? (
            <p className="p-6 text-xs text-[#5C5953]">No versions recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#141414]/10 max-h-[540px] overflow-y-auto">
              {versions.map((v) => (
                <div key={v.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      v{v.version_number} · {v.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-[#0D343E] text-white">
                      {v.snapshot_type}
                    </span>
                  </div>
                  <p className="text-[#4A4843]">{v.commit_message || "No description"}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[10px] text-[#5C5953]">
                      {v.file_count} files · {new Date(v.created_at).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRestore(v.id, v.version_number)}
                      className="inline-flex items-center gap-1 border border-[#141414]/25 px-2.5 py-1 font-mono-label text-[10px] uppercase hover:bg-[#6F0D10] hover:text-white transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-[#F6F4EF] border border-[#141414]/15 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#141414]/12 pb-3">
            <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-[#6F0D10]" />
              COMPARE VERSIONS
            </h2>
            <div className="flex items-center gap-2 text-xs font-mono">
              <select
                value={compareLeftId}
                onChange={(e) => setCompareLeftId(e.target.value)}
                className="bg-white border border-[#141414]/20 px-2 py-1"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.version_number} ({v.label})
                  </option>
                ))}
              </select>
              <span>→</span>
              <select
                value={compareRightId}
                onChange={(e) => setCompareRightId(e.target.value)}
                className="bg-white border border-[#141414]/20 px-2 py-1"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.version_number} ({v.label})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {allDiffPaths.length === 0 ? (
            <p className="text-xs text-[#5C5953]">Select two versions to inspect file-level diffs.</p>
          ) : (
            <div className="space-y-4 max-h-[480px] overflow-y-auto">
              {allDiffPaths.map((filePath) => {
                const lf = leftVer?.files_snapshot?.find((f) => f.path === filePath);
                const rf = rightVer?.files_snapshot?.find((f) => f.path === filePath);
                const status = !lf
                  ? "ADDED"
                  : !rf
                  ? "REMOVED"
                  : lf.content === rf.content
                  ? "UNCHANGED"
                  : "MODIFIED";

                return (
                  <div key={filePath} className="border border-[#141414]/15 bg-white">
                    <div className="px-3 py-2 bg-[#EFECE6] border-b border-[#141414]/10 flex items-center justify-between text-xs font-mono">
                      <span>{filePath}</span>
                      <span
                        className={`text-[10px] font-bold ${
                          status === "ADDED"
                            ? "text-emerald-700"
                            : status === "REMOVED" || status === "MODIFIED"
                            ? "text-[#6F0D10]"
                            : "text-[#5C5953]"
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                    {status !== "UNCHANGED" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#141414]/10 font-mono text-[10px]">
                        <pre className="p-2.5 overflow-x-auto max-h-40 bg-rose-50/40 whitespace-pre-wrap">
                          {lf?.content ?? "(not present)"}
                        </pre>
                        <pre className="p-2.5 overflow-x-auto max-h-40 bg-emerald-50/40 whitespace-pre-wrap">
                          {rf?.content ?? "(removed)"}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
