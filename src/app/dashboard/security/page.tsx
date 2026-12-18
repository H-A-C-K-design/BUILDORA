"use client";

import React, { useEffect, useState, useCallback } from "react";
import { ShieldCheck, Play, RefreshCw, Download, AlertTriangle } from "lucide-react";

interface SecurityScan {
  id: string;
  status: string;
  overall_risk: string;
  summary: string;
  files_scanned: number;
  confirmed_count: number;
  suspected_count: number;
  created_at: string;
}

interface SecurityFinding {
  id: string;
  scan_id: string;
  severity: string;
  confidence: "confirmed" | "suspected";
  category: string;
  title: string;
  description: string;
  file_path: string;
  line_number: number | null;
  code_snippet: string | null;
  remediation: string;
  status: string;
}

export default function SecurityCenterPage() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState("");
  const [scans, setScans] = useState<SecurityScan[]>([]);
  const [findings, setFindings] = useState<SecurityFinding[]>([]);
  const [severityFilter, setSeverityFilter] = useState("all");
  const [running, setRunning] = useState(false);

  const loadSecurityData = useCallback(async (pid: string) => {
    if (!pid) return;
    const res = await fetch(`/api/projects/${pid}/security`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setScans(data.scans ?? []);
      setFindings(data.findings ?? []);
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
      if (active) void loadSecurityData(projectId);
    });
    return () => {
      active = false;
    };
  }, [projectId, loadSecurityData]);

  const runScan = async (retestOfScanId?: string) => {
    if (!projectId || running) return;
    setRunning(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/security`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retestOfScanId, useAiReview: true }),
      });
      if (res.ok) {
        await loadSecurityData(projectId);
      }
    } finally {
      setRunning(false);
    }
  };

  const latestScan = scans[0];
  const latestFindings = latestScan
    ? findings.filter((f) => f.scan_id === latestScan.id)
    : [];
  const filteredFindings = latestFindings.filter(
    (f) => severityFilter === "all" || f.severity === severityFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/15 pb-5">
        <div>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / CODE ANALYSIS · SECRET DETECTION · DEPENDENCY AUDIT
          </p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
            SECURITY CENTER
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

          <button
            type="button"
            disabled={!projectId || running}
            onClick={() => void runScan()}
            className="inline-flex items-center gap-2 bg-[#6F0D10] hover:bg-[#891115] disabled:opacity-40 text-white px-4 py-2 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? "SCANNING CODE..." : "RUN SECURITY SCAN"}
          </button>

          {latestScan && (
            <>
              <button
                type="button"
                disabled={running}
                onClick={() => void runScan(latestScan.id)}
                className="inline-flex items-center gap-1.5 border border-[#141414]/25 bg-[#F6F4EF] px-3 py-2 font-mono-label text-[10px] uppercase cursor-pointer hover:bg-[#141414] hover:text-white transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retest Fixes
              </button>
              <a
                href={`/api/projects/${projectId}/security?format=report`}
                className="inline-flex items-center gap-1.5 border border-[#141414]/25 bg-[#F6F4EF] px-3 py-2 font-mono-label text-[10px] uppercase hover:bg-[#141414] hover:text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download Report
              </a>
            </>
          )}
        </div>
      </div>

      {/* Scan Summary Strip */}
      {latestScan ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#0D343E] text-white p-5">
            <p className="font-mono-label text-[10px] uppercase opacity-70">Overall Risk</p>
            <p className="font-display text-3xl font-bold uppercase mt-1">
              {latestScan.overall_risk}
            </p>
          </div>
          <div className="bg-[#F6F4EF] border border-[#141414]/15 p-5">
            <p className="font-mono-label text-[10px] uppercase text-[#5C5953]">Files Scanned</p>
            <p className="font-display text-3xl font-bold mt-1">{latestScan.files_scanned}</p>
          </div>
          <div className="bg-[#F6F4EF] border border-[#141414]/15 p-5">
            <p className="font-mono-label text-[10px] uppercase text-[#6F0D10]">
              Confirmed Vulnerabilities
            </p>
            <p className="font-display text-3xl font-bold mt-1">{latestScan.confirmed_count}</p>
          </div>
          <div className="bg-[#F6F4EF] border border-[#141414]/15 p-5">
            <p className="font-mono-label text-[10px] uppercase text-[#5C5953]">Suspected Issues</p>
            <p className="font-display text-3xl font-bold mt-1">{latestScan.suspected_count}</p>
          </div>
        </div>
      ) : (
        <div className="border border-[#141414]/15 bg-[#F6F4EF] p-10 text-center space-y-3">
          <ShieldCheck className="w-8 h-8 mx-auto text-[#0D343E]" />
          <p className="font-display text-2xl uppercase">NO SECURITY SCANS EXECUTED YET</p>
          <p className="text-xs text-[#5C5953]">
            Click &quot;Run Security Scan&quot; to analyze actual project source files, secrets,
            dependencies, and authentication patterns.
          </p>
        </div>
      )}

      {/* Findings List */}
      {latestScan && (
        <div className="bg-[#F6F4EF] border border-[#141414]/15">
          <div className="px-5 py-3.5 border-b border-[#141414]/12 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono-label text-xs uppercase font-semibold">
              Findings ({filteredFindings.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {["all", "critical", "high", "medium", "low", "informational"].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 font-mono-label text-[10px] uppercase border cursor-pointer ${
                    severityFilter === sev
                      ? "bg-[#6F0D10] text-white border-[#6F0D10]"
                      : "bg-white border-[#141414]/20"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          {filteredFindings.length === 0 ? (
            <p className="p-6 text-xs text-[#5C5953]">
              No findings matching this severity filter in the latest scan.
            </p>
          ) : (
            <div className="divide-y divide-[#141414]/12">
              {filteredFindings.map((f) => (
                <div key={f.id} className="p-5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 font-mono-label text-[10px] uppercase font-bold ${
                          f.severity === "critical" || f.severity === "high"
                            ? "bg-[#6F0D10] text-white"
                            : "bg-[#0D343E] text-white"
                        }`}
                      >
                        {f.severity}
                      </span>
                      <span
                        className={`px-2 py-0.5 font-mono-label text-[10px] uppercase border ${
                          f.confidence === "confirmed"
                            ? "border-[#6F0D10] text-[#6F0D10] font-semibold"
                            : "border-[#141414]/30 text-[#5C5953]"
                        }`}
                      >
                        {f.confidence}
                      </span>
                      <span className="font-semibold text-sm">{f.title}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#5C5953]">
                      {f.file_path}
                      {f.line_number ? `:${f.line_number}` : ""}
                    </span>
                  </div>
                  <p className="text-[#4A4843]">{f.description}</p>
                  {f.code_snippet && (
                    <pre className="bg-[#141414] text-[#EFECE6] p-2.5 font-mono text-[11px] overflow-x-auto">
                      {f.code_snippet}
                    </pre>
                  )}
                  <div className="bg-[#EFECE6] border-l-2 border-[#0D343E] p-2.5 text-[11px]">
                    <strong className="uppercase font-mono-label text-[10px]">Remediation: </strong>
                    {f.remediation}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Historical Scans */}
      {scans.length > 1 && (
        <div className="bg-[#F6F4EF] border border-[#141414]/15 p-5 space-y-3">
          <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#6F0D10]" />
            SCAN HISTORY
          </h2>
          <div className="divide-y divide-[#141414]/10 text-xs font-mono">
            {scans.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between">
                <span>
                  {new Date(s.created_at).toLocaleString()} · {s.overall_risk.toUpperCase()}
                </span>
                <span>
                  {s.confirmed_count} confirmed / {s.suspected_count} suspected
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
