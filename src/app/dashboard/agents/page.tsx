"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Bot, Play, Loader2, CheckCircle2, XCircle } from "lucide-react";

type AgentName = "Planner" | "Frontend" | "Backend" | "Database" | "Testing" | "Security";

const AGENTS: Array<{ name: AgentName; role: string }> = [
  { name: "Planner", role: "Analyzes requirements, breaks down tasks, and designs architecture." },
  { name: "Frontend", role: "Generates React/TSX components, responsive layouts, and animations." },
  { name: "Backend", role: "Generates APIs, server handlers, business logic, and DB operations." },
  { name: "Database", role: "Generates normalized SQL schemas, foreign keys, and migrations." },
  { name: "Testing", role: "Executes real esbuild compilation checks and validates project files." },
  { name: "Security", role: "Scans code for secrets, SQLi, XSS, auth flaws, and remediations." },
];

export default function AiAgentsPage() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [instruction, setInstruction] = useState("");
  const [runningAgent, setRunningAgent] = useState<AgentName | null>(null);
  const [liveLog, setLiveLog] = useState<string>("");
  const [tasks, setTasks] = useState<
    Array<{
      id: string;
      agent_name: string;
      status: string;
      summary: string;
      duration_ms: number | null;
      error_message: string | null;
      created_at: string;
    }>
  >([]);

  const loadTasks = useCallback(async (pid: string) => {
    if (!pid) return;
    const res = await fetch(`/api/projects/${pid}/builder`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setConversationId(data.activeConversation?.id ?? "");
      setTasks(data.agentTasks ?? []);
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
      if (active) void loadTasks(projectId);
    });
    return () => {
      active = false;
    };
  }, [projectId, loadTasks]);

  const runAgent = async (agentName: AgentName) => {
    if (!projectId || !conversationId || runningAgent) return;
    setRunningAgent(agentName);
    setLiveLog("");

    try {
      const res = await fetch(`/api/projects/${projectId}/builder/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          prompt:
            instruction.trim() ||
            `Execute ${agentName} Agent inspection and updates for the current workspace.`,
          onlyAgent: agentName,
        }),
      });
      if (!res.ok || !res.body) {
        const d = await res.json().catch(() => ({}));
        setLiveLog(`Error: ${d.error || res.statusText}`);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setLiveLog((prev) => prev + decoder.decode(value, { stream: true }));
      }
      await loadTasks(projectId);
    } finally {
      setRunningAgent(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/15 pb-5">
        <div>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / SPECIALIZED MULTI-AGENT SYSTEM
          </p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
            AI AGENT CONTROL CENTER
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

      <div className="bg-[#F6F4EF] border border-[#141414]/15 p-4 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Optional directive for the agent (e.g. 'Audit auth middleware' or 'Add pricing section')..."
          className="flex-1 bg-white border border-[#141414]/20 px-3 py-2 text-xs"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {AGENTS.map((ag) => (
          <div
            key={ag.name}
            className="bg-[#F6F4EF] border border-[#141414]/15 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-label text-xs uppercase font-bold text-[#0D343E] flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#6F0D10]" />
                  {ag.name} Agent
                </span>
                <span className="font-mono text-[10px] text-[#5C5953]">LIVE AI / EXEC</span>
              </div>
              <p className="text-xs text-[#4A4843]">{ag.role}</p>
            </div>
            <button
              type="button"
              disabled={!projectId || Boolean(runningAgent)}
              onClick={() => void runAgent(ag.name)}
              className="inline-flex items-center justify-center gap-2 bg-[#141414] hover:bg-[#6F0D10] disabled:opacity-40 text-white py-2.5 px-4 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer transition-colors"
            >
              {runningAgent === ag.name ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Running...
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Execute {ag.name}
                </>
              )}
            </button>
          </div>
        ))}
      </div>

      {liveLog && (
        <div className="bg-[#0D343E] text-[#EFECE6] p-4 font-mono text-[11px] max-h-56 overflow-y-auto whitespace-pre-wrap">
          {liveLog}
        </div>
      )}

      <section className="bg-[#F6F4EF] border border-[#141414]/15">
        <div className="px-5 py-4 border-b border-[#141414]/12">
          <h2 className="font-display text-2xl font-bold uppercase">
            EXECUTION LOGS ({tasks.length})
          </h2>
        </div>
        {tasks.length === 0 ? (
          <p className="p-6 text-xs text-[#5C5953]">
            No agent execution records exist for this project yet.
          </p>
        ) : (
          <div className="divide-y divide-[#141414]/10">
            {tasks.map((t) => (
              <div key={t.id} className="p-4 flex items-start justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono-label text-[10px] uppercase">
                    {t.status === "completed" ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    ) : t.status === "failed" ? (
                      <XCircle className="w-3.5 h-3.5 text-[#6F0D10]" />
                    ) : (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span className="font-bold">{t.agent_name} Agent</span>
                    <span className="text-[#5C5953]">{t.status}</span>
                    {t.duration_ms != null && (
                      <span className="text-[#5C5953]">· {t.duration_ms}ms</span>
                    )}
                  </div>
                  <p className="text-[#4A4843]">{t.summary}</p>
                  {t.error_message && (
                    <p className="text-[#6F0D10] font-mono text-[11px]">{t.error_message}</p>
                  )}
                </div>
                <span className="font-mono text-[10px] text-[#5C5953] shrink-0">
                  {new Date(t.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
