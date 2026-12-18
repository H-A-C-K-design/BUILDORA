"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Database,
  Play,
  Table as TableIcon,
  GitBranch,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Plus,
} from "lucide-react";

interface ProjectOption {
  id: string;
  name: string;
}

interface DbConnection {
  id: string;
  name: string;
  provider: string;
  host: string;
  database_name: string;
  ssl_enabled: boolean;
  status: string;
  last_checked_at: string | null;
  proposed_migrations: Array<{
    id: string;
    createdAt: string;
    summary: string;
    sql: string;
    applied: boolean;
  }>;
}

export default function DatabaseManagementPage() {
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectId, setProjectId] = useState("");
  const [connections, setConnections] = useState<DbConnection[]>([]);
  const [activeConnId, setActiveConnId] = useState("");

  const [connName, setConnName] = useState("Primary Project DB");
  const [provider, setProvider] = useState<"postgresql" | "supabase">("postgresql");
  const [connUrl, setConnUrl] = useState("");
  const [sslEnabled, setSslEnabled] = useState(true);
  const [connectMsg, setConnectMsg] = useState<string | null>(null);

  const [tables, setTables] = useState<Array<{ table_name: string; table_type: string }>>([]);
  const [columns, setColumns] = useState<
    Array<{ table_name: string; column_name: string; data_type: string; is_nullable: string }>
  >([]);
  const [relationships, setRelationships] = useState<
    Array<{ source_table: string; source_column: string; target_table: string; target_column: string }>
  >([]);
  const [selectedTable, setSelectedTable] = useState("");
  const [rowsPreview, setRowsPreview] = useState<Record<string, unknown>[]>([]);

  const [sqlInput, setSqlInput] = useState("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';");
  const [sqlResult, setSqlResult] = useState<{
    command?: string;
    rowCount?: number;
    fields?: string[];
    rows?: Record<string, unknown>[];
    durationMs?: number;
  } | null>(null);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [destructiveConfirmPending, setDestructiveConfirmPending] = useState<
    null | { type: "query" } | { type: "migration"; migrationId: string }
  >(null);

  const [schemaPrompt, setSchemaPrompt] = useState("");
  const [generatingSchema, setGeneratingSchema] = useState(false);

  const [fsCollections, setFsCollections] = useState<string[]>([]);
  const [fsSelectedCol, setFsSelectedCol] = useState<string>("projects");
  const [fsDocs, setFsDocs] = useState<Array<{ id: string; data: Record<string, unknown> }>>([]);
  const [fsDbId, setFsDbId] = useState("(default)");

  const inspectFirestore = useCallback(
    async (pid: string, collectionName: string) => {
      if (!pid) return;
      const res = await fetch(`/api/projects/${pid}/database`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "inspect_firestore", collectionName }),
      });
      if (res.ok) {
        const d = await res.json();
        setFsCollections(d.collections ?? []);
        setFsDocs(d.documents ?? []);
        setFsDbId(d.databaseId || "(default)");
      }
    },
    []
  );

  useEffect(() => {
    fetch("/api/projects", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = d.projects ?? [];
        setProjects(list);
        if (list[0]?.id) setProjectId(list[0].id);
      });
  }, []);

  const loadConnections = useCallback(async (pid: string) => {
    if (!pid) return;
    const res = await fetch(`/api/projects/${pid}/database`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setConnections(data.connections ?? []);
      if (data.connections?.[0]?.id) {
        setActiveConnId((prev) => prev || data.connections[0].id);
      } else {
        setActiveConnId("");
      }
    }
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      void loadConnections(projectId);
      void inspectFirestore(projectId, fsSelectedCol);
    });
    return () => {
      active = false;
    };
  }, [projectId, loadConnections, inspectFirestore, fsSelectedCol]);

  const inspectDatabase = useCallback(
    async (cid: string, tableName?: string) => {
      if (!projectId || !cid) return;
      const res = await fetch(`/api/projects/${projectId}/database`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "inspect", connectionId: cid, tableName }),
      });
      if (res.ok) {
        const data = await res.json();
        setTables(data.tables ?? []);
        setColumns(data.columns ?? []);
        setRelationships(data.relationships ?? []);
        if (tableName) setRowsPreview(data.rowsPreview ?? []);
      }
    },
    [projectId]
  );

  useEffect(() => {
    if (!activeConnId) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void inspectDatabase(activeConnId);
    });
    return () => {
      active = false;
    };
  }, [activeConnId, inspectDatabase]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setConnectMsg(null);
    const res = await fetch(`/api/projects/${projectId}/database`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "connect",
        name: connName,
        provider,
        connectionUrl: connUrl,
        sslEnabled,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setConnectMsg(`Error: ${data.error}`);
      return;
    }
    setConnUrl("");
    setConnectMsg(`Connected to ${data.connection.database_name} (${data.connection.host}).`);
    await loadConnections(projectId);
    setActiveConnId(data.connection.id);
  };

  const executeSql = async (confirmDestructive = false) => {
    if (!projectId || !activeConnId) return;
    setSqlError(null);
    const res = await fetch(`/api/projects/${projectId}/database`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "query",
        connectionId: activeConnId,
        sql: sqlInput,
        confirmDestructive,
      }),
    });
    const data = await res.json();
    if (res.status === 409 && data.requiresConfirmation) {
      setDestructiveConfirmPending({ type: "query" });
      return;
    }
    if (!res.ok) {
      setSqlError(data.error || "Query failed");
      return;
    }
    setDestructiveConfirmPending(null);
    setSqlResult(data);
    void inspectDatabase(activeConnId, selectedTable || undefined);
  };

  const applyMigration = async (migrationId: string, confirmDestructive = false) => {
    if (!projectId || !activeConnId) return;
    const res = await fetch(`/api/projects/${projectId}/database`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "apply_migration",
        connectionId: activeConnId,
        migrationId,
        confirmDestructive,
      }),
    });
    const data = await res.json();
    if (res.status === 409 && data.requiresConfirmation) {
      setDestructiveConfirmPending({ type: "migration", migrationId });
      return;
    }
    if (!res.ok) {
      setSqlError(data.error || "Migration failed");
      return;
    }
    setDestructiveConfirmPending(null);
    await loadConnections(projectId);
    await inspectDatabase(activeConnId);
  };

  const generateAiSchema = async () => {
    if (!projectId || !schemaPrompt.trim()) return;
    setGeneratingSchema(true);
    setSqlError(null);
    try {
      const convRes = await fetch(`/api/projects/${projectId}/builder`);
      const convData = await convRes.json();
      const convId = convData.activeConversation?.id;
      if (!convId) throw new Error("No conversation available");

      const res = await fetch(`/api/projects/${projectId}/builder/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: convId,
          prompt: schemaPrompt,
          onlyAgent: "Database",
        }),
      });
      if (!res.ok || !res.body) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Failed to run Database Agent");
      }
      const reader = res.body.getReader();
      while (!(await reader.read()).done) {}
      setSchemaPrompt("");
      await loadConnections(projectId);
    } catch (err) {
      setSqlError(err instanceof Error ? err.message : "Database Agent failed");
    } finally {
      setGeneratingSchema(false);
    }
  };

  const activeConn = connections.find((c) => c.id === activeConnId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/15 pb-5">
        <div>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / CLOUD FIRESTORE &amp; POSTGRESQL STUDIO
          </p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
            DATABASE MANAGEMENT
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

      {/* LIVE CLOUD FIRESTORE EXPLORER */}
      <div className="bg-[#0D343E] text-[#EFECE6] border border-[#141414] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div>
            <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#E5A9AA]">
              ACTIVE FIRESTORE INSTANCE · {fsDbId}
            </p>
            <h2 className="font-display text-2xl font-bold uppercase">
              CLOUD FIRESTORE COLLECTIONS ({fsCollections.length})
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(fsCollections.length > 0
              ? fsCollections
              : ["users", "profiles", "projects", "project_files", "project_versions", "agent_tasks"]
            ).map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => {
                  setFsSelectedCol(col);
                  void inspectFirestore(projectId, col);
                }}
                className={`px-2.5 py-1 font-mono text-[10px] border cursor-pointer ${
                  fsSelectedCol === col
                    ? "bg-[#6F0D10] border-[#6F0D10] text-white"
                    : "border-white/20 text-white/80 hover:bg-white/10"
                }`}
              >
                {col}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#09242B] border border-white/10 p-3 max-h-56 overflow-y-auto space-y-2">
          <p className="font-mono text-[10px] uppercase text-white/70">
            Collection: /{fsSelectedCol} ({fsDocs.length} owned document(s))
          </p>
          {fsDocs.length === 0 ? (
            <p className="text-xs text-white/60">
              No owned documents visible in /{fsSelectedCol} yet (or collection is server-locked).
            </p>
          ) : (
            fsDocs.map((doc) => (
              <div key={doc.id} className="border border-white/10 p-2.5 font-mono text-[10px]">
                <p className="text-[#E5A9AA] font-semibold mb-1">docId: {doc.id}</p>
                <pre className="whitespace-pre-wrap text-white/80 overflow-x-auto">
                  {JSON.stringify(doc.data, null, 2).slice(0, 600)}
                </pre>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Connect Form + Active Connection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleConnect}
          className="lg:col-span-5 bg-[#F6F4EF] border border-[#141414]/15 p-5 space-y-4"
        >
          <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#6F0D10]" />
            CONNECT PROJECT DATABASE
          </h2>
          <p className="text-xs text-[#5C5953]">
            Credentials are AES-256-GCM encrypted in server storage and never exposed to browser
            responses.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={connName}
              onChange={(e) => setConnName(e.target.value)}
              placeholder="Connection Name"
              className="bg-white border border-[#141414]/20 px-3 py-2 text-xs"
            />
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as "postgresql" | "supabase")}
              className="bg-white border border-[#141414]/20 px-3 py-2 text-xs"
            >
              <option value="postgresql">PostgreSQL</option>
              <option value="supabase">Supabase Postgres</option>
            </select>
          </div>
          <input
            type="password"
            required
            value={connUrl}
            onChange={(e) => setConnUrl(e.target.value)}
            placeholder="postgresql://user:password@host:5432/dbname"
            className="w-full bg-white border border-[#141414]/20 px-3 py-2 text-xs font-mono"
          />
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={sslEnabled}
              onChange={(e) => setSslEnabled(e.target.checked)}
              className="accent-[#6F0D10]"
            />
            <span>Require SSL / TLS</span>
          </label>
          <button
            type="submit"
            className="bg-[#0D343E] hover:bg-[#141414] text-white px-5 py-2.5 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer"
          >
            Test &amp; Save Connection
          </button>
          {connectMsg && <p className="text-xs font-mono text-[#6F0D10]">{connectMsg}</p>}
        </form>

        {/* AI Database Schema Proposal */}
        <div className="lg:col-span-7 bg-[#F6F4EF] border border-[#141414]/15 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#6F0D10]" />
              AI DATABASE AGENT &amp; MIGRATIONS
            </h2>
            {activeConn && (
              <span className="font-mono-label text-[10px] uppercase px-2.5 py-1 bg-emerald-700 text-white">
                {activeConn.status} · {activeConn.host}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={schemaPrompt}
              onChange={(e) => setSchemaPrompt(e.target.value)}
              placeholder="e.g. Create a student management application with users, students, teachers, courses, enrollments, attendance"
              className="flex-1 bg-white border border-[#141414]/20 px-3 py-2 text-xs"
            />
            <button
              type="button"
              disabled={generatingSchema || !schemaPrompt.trim()}
              onClick={() => void generateAiSchema()}
              className="bg-[#6F0D10] hover:bg-[#891115] disabled:opacity-40 text-white px-4 py-2 font-mono-label text-[10px] uppercase cursor-pointer"
            >
              {generatingSchema ? "GENERATING..." : "PROPOSE SCHEMA"}
            </button>
          </div>

          {activeConn?.proposed_migrations && activeConn.proposed_migrations.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {activeConn.proposed_migrations.map((m) => (
                <div key={m.id} className="p-3 bg-white border border-[#141414]/15 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{m.summary}</span>
                    {m.applied ? (
                      <span className="text-emerald-700 font-mono text-[10px] uppercase flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void applyMigration(m.id, false)}
                        className="bg-[#141414] text-white px-3 py-1 font-mono-label text-[10px] uppercase cursor-pointer"
                      >
                        Approve &amp; Apply Migration
                      </button>
                    )}
                  </div>
                  <pre className="bg-[#EFECE6] p-2 font-mono text-[10px] overflow-x-auto max-h-24">
                    {m.sql}
                  </pre>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#5C5953]">
              No pending migrations. Ask the AI Database Agent to generate SQL schemas for your app.
            </p>
          )}
        </div>
      </div>

      {/* Table Explorer + Relationships + Row Inspector + SQL Editor */}
      {connections.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Table List */}
          <div className="lg:col-span-3 bg-[#F6F4EF] border border-[#141414]/15 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
                TABLES ({tables.length})
              </span>
              <select
                value={activeConnId}
                onChange={(e) => setActiveConnId(e.target.value)}
                className="bg-white border border-[#141414]/20 text-[10px] px-1.5 py-1"
              >
                {connections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="divide-y divide-[#141414]/10 max-h-80 overflow-y-auto">
              {tables.map((t) => (
                <button
                  key={t.table_name}
                  type="button"
                  onClick={() => {
                    setSelectedTable(t.table_name);
                    void inspectDatabase(activeConnId, t.table_name);
                  }}
                  className={`w-full text-left px-2.5 py-2 text-xs font-mono flex items-center gap-2 cursor-pointer ${
                    selectedTable === t.table_name
                      ? "bg-[#0D343E] text-white"
                      : "hover:bg-black/5"
                  }`}
                >
                  <TableIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.table_name}</span>
                </button>
              ))}
            </div>

            {relationships.length > 0 && (
              <div className="pt-3 border-t border-[#141414]/15 space-y-1.5">
                <p className="font-mono-label text-[10px] uppercase flex items-center gap-1 text-[#6F0D10]">
                  <GitBranch className="w-3 h-3" /> Relationships
                </p>
                {relationships.map((r, i) => (
                  <p key={i} className="text-[10px] font-mono text-[#4A4843]">
                    {r.source_table}.{r.source_column} → {r.target_table}.{r.target_column}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Schema + Rows + SQL Editor */}
          <div className="lg:col-span-9 space-y-5">
            {selectedTable && (
              <div className="bg-[#F6F4EF] border border-[#141414]/15 p-4 space-y-3">
                <h3 className="font-mono-label text-xs uppercase font-semibold">
                  Schema &amp; Rows: public.{selectedTable}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {columns
                    .filter((c) => c.table_name === selectedTable)
                    .map((c) => (
                      <span
                        key={c.column_name}
                        className="px-2 py-1 bg-white border border-[#141414]/15 text-[11px] font-mono"
                      >
                        {c.column_name}: <span className="text-[#6F0D10]">{c.data_type}</span>
                      </span>
                    ))}
                </div>
                <div className="overflow-x-auto max-h-56 border border-[#141414]/10 bg-white">
                  {rowsPreview.length === 0 ? (
                    <p className="p-4 text-xs text-[#5C5953]">Table has 0 rows.</p>
                  ) : (
                    <table className="w-full text-left text-[11px] font-mono border-collapse">
                      <thead className="bg-[#EFECE6] border-b border-[#141414]/15">
                        <tr>
                          {Object.keys(rowsPreview[0]).map((col) => (
                            <th key={col} className="p-2 border-r border-[#141414]/10">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rowsPreview.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-[#141414]/10">
                            {Object.values(row).map((val, cIdx) => (
                              <td key={cIdx} className="p-2 border-r border-[#141414]/10 max-w-[200px] truncate">
                                {val === null ? "NULL" : typeof val === "object" ? JSON.stringify(val) : String(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* SQL Query Editor */}
            <div className="bg-[#F6F4EF] border border-[#141414]/15 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-label text-xs uppercase font-semibold flex items-center gap-2">
                  <Database className="w-3.5 h-3.5 text-[#6F0D10]" />
                  SQL Query Editor
                </span>
                <button
                  type="button"
                  onClick={() => void executeSql(false)}
                  className="inline-flex items-center gap-1.5 bg-[#6F0D10] text-white px-4 py-1.5 font-mono-label text-[10px] uppercase cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  Run Query
                </button>
              </div>
              <textarea
                rows={4}
                value={sqlInput}
                onChange={(e) => setSqlInput(e.target.value)}
                className="w-full bg-[#141414] text-[#EFECE6] font-mono text-xs p-3 focus:outline-none"
              />
              {sqlError && (
                <p className="text-xs text-[#6F0D10] font-mono">{sqlError}</p>
              )}
              {sqlResult && (
                <div className="space-y-2">
                  <p className="text-[11px] font-mono text-[#0D343E]">
                    {sqlResult.command} · {sqlResult.rowCount ?? 0} row(s) · {sqlResult.durationMs}ms
                  </p>
                  {sqlResult.rows && sqlResult.rows.length > 0 && (
                    <div className="overflow-x-auto max-h-56 border border-[#141414]/15 bg-white">
                      <table className="w-full text-left text-[11px] font-mono">
                        <thead className="bg-[#EFECE6]">
                          <tr>
                            {(sqlResult.fields ?? []).map((f) => (
                              <th key={f} className="p-2 border-r border-[#141414]/10">
                                {f}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sqlResult.rows.map((row, idx) => (
                            <tr key={idx} className="border-t border-[#141414]/10">
                              {(sqlResult.fields ?? []).map((f) => (
                                <td key={f} className="p-2 border-r border-[#141414]/10 truncate max-w-[220px]">
                                  {row[f] === null ? "NULL" : String(row[f])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Destructive SQL Confirmation Modal */}
      {destructiveConfirmPending && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-[#EFECE6] border-2 border-[#6F0D10] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#6F0D10]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-display text-2xl font-bold uppercase">
                CONFIRM DESTRUCTIVE SQL
              </h3>
            </div>
            <p className="text-xs text-[#4A4843]">
              This SQL operation alters schema or modifies/deletes existing database rows. Verify
              the statement and approve explicitly before execution.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDestructiveConfirmPending(null)}
                className="px-4 py-2 border border-[#141414]/25 font-mono-label text-[10px] uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  destructiveConfirmPending.type === "query"
                    ? void executeSql(true)
                    : void applyMigration(destructiveConfirmPending.migrationId, true)
                }
                className="px-4 py-2 bg-[#6F0D10] text-white font-mono-label text-[10px] uppercase cursor-pointer"
              >
                Approve &amp; Execute
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
