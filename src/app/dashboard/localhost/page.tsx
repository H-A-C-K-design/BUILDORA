"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Play,
  Square,
  RefreshCw,
  ExternalLink,
  FolderOpen,
  FileCode2,
  Terminal,
  AlertCircle,
  Globe,
} from "lucide-react";

interface LocalhostProjectRow {
  supported: boolean;
  reason?: string;
  running: boolean;
  projectId: string;
  projectName: string;
  port: number | null;
  url: string | null;
  workspaceDir: string | null;
  filesOnDisk: Array<{ path: string; sizeBytes: number; language: string }>;
  compileSuccess: boolean;
  compileErrors: Array<{ file: string; line: number; text: string }>;
  startedAt: string | null;
  logs: string[];
}

export default function LocalhostRunnerPage() {
  const [supported, setSupported] = useState(true);
  const [reason, setReason] = useState<string | undefined>();
  const [rows, setRows] = useState<LocalhostProjectRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const res = await fetch("/api/localhost", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setSupported(Boolean(data.supported));
      setReason(data.reason);
      setRows(data.projects ?? []);
    } catch {
      setError("Failed to load localhost runtime state.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadAll();
    });
    return () => {
      active = false;
    };
  }, [loadAll]);

  const runAction = async (
    projectId: string,
    action: "start" | "stop" | "restart" | "sync"
  ) => {
    setBusyId(projectId);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/localhost`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Localhost action failed.");
        return;
      }
      await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">
            Local Runtime Environment
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827] mt-0.5">
            Localhost Website &amp; File Runner
          </h1>
          <p className="text-xs text-[#6B7280] mt-1">
            Materializes generated project files to disk and serves each built application on a dedicated{" "}
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#E5E7EB]">
              127.0.0.1
            </code>{" "}
            localhost port.
          </p>
        </div>

        <button
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] cursor-pointer shadow-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Status
        </button>
      </div>

      {!supported && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{reason}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E5E7EB] p-12 text-center space-y-3 shadow-xs">
          <Globe className="w-8 h-8 text-[#9CA3AF] mx-auto" />
          <h2 className="text-lg font-semibold text-[#111827]">No Projects Available</h2>
          <p className="text-xs text-[#6B7280] max-w-md mx-auto">
            Create or generate an application first. Once generated, Buildora automatically writes the files to disk and launches it on localhost.
          </p>
          <Link
            href="/dashboard/projects/new"
            className="inline-flex items-center gap-2 rounded-full bg-[#111827] text-white px-5 py-2.5 text-xs font-medium hover:bg-[#1F2937]"
          >
            Create New Project
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {rows.map((row) => (
            <div
              key={row.projectId}
              className="rounded-3xl bg-white border border-[#E5E7EB] p-6 space-y-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/dashboard/projects/${row.projectId}/builder`}
                      className="text-base font-semibold text-[#111827] hover:underline"
                    >
                      {row.projectName}
                    </Link>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                        row.running
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-[#F3F4F6] text-[#6B7280]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          row.running ? "bg-emerald-500 animate-pulse" : "bg-[#9CA3AF]"
                        }`}
                      />
                      {row.running ? `RUNNING :${row.port}` : "STOPPED"}
                    </span>
                  </div>
                  {row.workspaceDir && (
                    <p className="text-[11px] font-mono text-[#6B7280] mt-1 flex items-center gap-1.5 break-all">
                      <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>{row.workspaceDir}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {row.running ? (
                    <>
                      <button
                        disabled={busyId === row.projectId || !supported}
                        onClick={() => void runAction(row.projectId, "restart")}
                        className="rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] p-2 text-[#111827] cursor-pointer"
                        title="Sync files & restart"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${busyId === row.projectId ? "animate-spin" : ""}`} />
                      </button>
                      <button
                        disabled={busyId === row.projectId || !supported}
                        onClick={() => void runAction(row.projectId, "stop")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1.5 text-[11px] font-medium hover:bg-rose-100 cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        Stop
                      </button>
                    </>
                  ) : (
                    <button
                      disabled={busyId === row.projectId || !supported}
                      onClick={() => void runAction(row.projectId, "start")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] text-white px-4 py-1.5 text-[11px] font-medium hover:bg-[#1F2937] disabled:opacity-40 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      {busyId === row.projectId ? "Starting..." : "Run on Localhost"}
                    </button>
                  )}
                </div>
              </div>

              {row.url && (
                <div className="rounded-2xl bg-[#F9FAFB] border border-[#E5E7EB] px-4 py-2.5 flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-[#111827] truncate">{row.url}</span>
                  <a
                    href={row.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] text-white px-3 py-1 text-[11px] font-medium hover:bg-[#1F2937] shrink-0"
                  >
                    Open Website
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              {/* Materialized Files on Disk */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#6B7280] flex items-center gap-1.5">
                  <FileCode2 className="w-3.5 h-3.5" />
                  Files on Local Disk ({row.filesOnDisk.length})
                </p>
                {row.filesOnDisk.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF]">
                    Click &ldquo;Run on Localhost&rdquo; to write workspace files to disk.
                  </p>
                ) : (
                  <div className="max-h-32 overflow-y-auto rounded-2xl border border-[#E5E7EB] divide-y divide-[#F3F4F6] text-[11px] font-mono">
                    {row.filesOnDisk.map((f) => (
                      <div key={f.path} className="px-3 py-1.5 flex items-center justify-between">
                        {row.url ? (
                          <a
                            href={`${row.url}/files/${f.path}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#111827] hover:underline truncate"
                          >
                            {f.path}
                          </a>
                        ) : (
                          <span className="text-[#374151] truncate">{f.path}</span>
                        )}
                        <span className="text-[#9CA3AF] shrink-0 ml-2">{f.sizeBytes} B</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Request / Server Logs */}
              {row.logs.length > 0 && (
                <div className="rounded-2xl bg-[#111827] text-[#E5E7EB] p-3 font-mono text-[10px] space-y-0.5 max-h-28 overflow-y-auto">
                  <p className="text-[#9CA3AF] flex items-center gap-1.5 mb-1">
                    <Terminal className="w-3 h-3" />
                    Localhost Server Logs
                  </p>
                  {row.logs.slice(-8).map((line, idx) => (
                    <p key={idx} className="truncate">
                      {line}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
