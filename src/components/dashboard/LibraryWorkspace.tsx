"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Monaco } from "@monaco-editor/react";
import {
  Library,
  FileCode2,
  FilePlus,
  Save,
  Search,
  Trash2,
  Edit3,
  Download,
  RefreshCw,
  FolderOpen,
  ExternalLink,
  Terminal,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Archive,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  configureMonacoDefaults,
  getMonacoLanguage,
  syncMonacoWorkspaceLibs,
  toMonacoModelPath,
} from "@/lib/editor/monaco-libs";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center text-xs text-[#9CA3AF]">
      Loading Monaco Editor...
    </div>
  ),
});

export interface LibraryProjectItem {
  id: string;
  name: string;
  framework: string;
  status: string;
  fileCount: number;
}

export interface LibraryFileItem {
  id: string;
  project_id: string;
  path: string;
  language: string;
  content: string;
  size_bytes: number;
  updated_at: string;
}

interface LocalhostState {
  supported: boolean;
  reason?: string;
  running: boolean;
  port: number | null;
  url: string | null;
  workspaceDir: string | null;
  filesOnDisk: Array<{ path: string; sizeBytes: number; language: string }>;
  logs: string[];
}

interface LibraryWorkspaceProps {
  projects: LibraryProjectItem[];
  initialFiles: LibraryFileItem[];
  initialProjectId: string;
}

function fileKey(projectId: string, path: string): string {
  return `${projectId}::${path}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function LibraryWorkspace({
  projects,
  initialFiles,
  initialProjectId,
}: LibraryWorkspaceProps) {
  const router = useRouter();
  const monacoRef = useRef<Monaco | null>(null);

  const [selectedProjectId, setSelectedProjectId] = useState<string>(initialProjectId || "all");
  const [files, setFiles] = useState<LibraryFileItem[]>(initialFiles);
  const [activeKey, setActiveKey] = useState<string>(() => {
    const scoped =
      initialProjectId && initialProjectId !== "all"
        ? initialFiles.filter((f) => f.project_id === initialProjectId)
        : initialFiles;
    const preferred =
      scoped.find((f) => f.path === "src/App.tsx" || f.path === "index.html") || scoped[0];
    return preferred ? fileKey(preferred.project_id, preferred.path) : "";
  });
  const [editorContent, setEditorContent] = useState<string>(() => {
    const scoped =
      initialProjectId && initialProjectId !== "all"
        ? initialFiles.filter((f) => f.project_id === initialProjectId)
        : initialFiles;
    const preferred =
      scoped.find((f) => f.path === "src/App.tsx" || f.path === "index.html") || scoped[0];
    return preferred ? preferred.content : "";
  });
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(() => new Set());
  const [rightTab, setRightTab] = useState<"files" | "localhost">("files");
  const [showFileTree, setShowFileTree] = useState(true);
  const [fileSearch, setFileSearch] = useState("");
  const [langFilter, setLangFilter] = useState("all");
  const [showNewFileInput, setShowNewFileInput] = useState(false);
  const [newFilePath, setNewFilePath] = useState("");
  const [newFileProjectId, setNewFileProjectId] = useState<string>(
    initialProjectId && initialProjectId !== "all" ? initialProjectId : projects[0]?.id ?? ""
  );
  const [savingFile, setSavingFile] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localhostState, setLocalhostState] = useState<LocalhostState | null>(null);

  const projectMap = useMemo(() => {
    const map = new Map<string, LibraryProjectItem>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const scopedFiles = useMemo(() => {
    if (selectedProjectId === "all") return files;
    return files.filter((f) => f.project_id === selectedProjectId);
  }, [files, selectedProjectId]);

  const availableLanguages = useMemo(() => {
    const set = new Set<string>();
    for (const f of scopedFiles) {
      if (f.language) set.add(f.language);
    }
    return Array.from(set).sort();
  }, [scopedFiles]);

  const filteredFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    return scopedFiles.filter((f) => {
      if (langFilter !== "all" && f.language !== langFilter) return false;
      if (!q) return true;
      const pName = projectMap.get(f.project_id)?.name.toLowerCase() ?? "";
      return (
        f.path.toLowerCase().includes(q) ||
        f.language.toLowerCase().includes(q) ||
        pName.includes(q)
      );
    });
  }, [scopedFiles, fileSearch, langFilter, projectMap]);

  const activeFile = useMemo(
    () => files.find((f) => fileKey(f.project_id, f.path) === activeKey) ?? null,
    [files, activeKey]
  );

  const activeProjectFiles = useMemo(() => {
    if (!activeFile) return scopedFiles;
    return files.filter((f) => f.project_id === activeFile.project_id);
  }, [files, activeFile, scopedFiles]);

  useEffect(() => {
    if (monacoRef.current) {
      syncMonacoWorkspaceLibs(monacoRef.current, activeProjectFiles, activeFile?.path);
    }
  }, [activeProjectFiles, activeFile?.path]);

  const loadLocalhostStatus = useCallback(async (projectId: string) => {
    if (!projectId || projectId === "all") {
      setLocalhostState(null);
      return;
    }
    try {
      const res = await fetch(`/api/projects/${projectId}/localhost`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as LocalhostState;
        setLocalhostState(data);
      }
    } catch {
      setLocalhostState(null);
    }
  }, []);

  useEffect(() => {
    if (selectedProjectId !== "all" && rightTab === "localhost") {
      void Promise.resolve().then(() => {
        void loadLocalhostStatus(selectedProjectId);
      });
    }
  }, [selectedProjectId, rightTab, loadLocalhostStatus]);

  const refreshFiles = async () => {
    setRefreshing(true);
    setError(null);
    try {
      const targets =
        selectedProjectId === "all"
          ? projects
          : projects.filter((p) => p.id === selectedProjectId);

      const responses = await Promise.all(
        targets.map(async (p) => {
          const res = await fetch(`/api/projects/${p.id}/files`, { cache: "no-store" });
          if (!res.ok) return null;
          const data = (await res.json()) as { files?: LibraryFileItem[] };
          return { projectId: p.id, items: data.files ?? [] };
        })
      );

      setFiles((prev) => {
        const nextMap = new Map<string, LibraryFileItem[]>();
        for (const f of prev) {
          const list = nextMap.get(f.project_id) ?? [];
          list.push(f);
          nextMap.set(f.project_id, list);
        }
        for (const r of responses) {
          if (r) {
            nextMap.set(r.projectId, r.items);
          }
        }
        return Array.from(nextMap.values())
          .flat()
          .sort((a, b) => a.path.localeCompare(b.path));
      });
      if (selectedProjectId !== "all") {
        void loadLocalhostStatus(selectedProjectId);
      }
      router.refresh();
    } catch {
      setError("Failed refreshing project files.");
    } finally {
      setRefreshing(false);
    }
  };

  const selectFile = (file: LibraryFileItem) => {
    setActiveKey(fileKey(file.project_id, file.path));
    setEditorContent(file.content);
    setNotice(null);
    setError(null);
  };

  const handleProjectChange = (nextProjectId: string) => {
    setSelectedProjectId(nextProjectId);
    setLangFilter("all");
    if (nextProjectId !== "all") {
      setNewFileProjectId(nextProjectId);
    }
    const nextScoped =
      nextProjectId === "all" ? files : files.filter((f) => f.project_id === nextProjectId);
    if (!nextScoped.some((f) => fileKey(f.project_id, f.path) === activeKey)) {
      const next = nextScoped[0] ?? null;
      setActiveKey(next ? fileKey(next.project_id, next.path) : "");
      setEditorContent(next ? next.content : "");
    }
    if (rightTab === "localhost" && nextProjectId !== "all") {
      void loadLocalhostStatus(nextProjectId);
    }
    router.replace(
      nextProjectId === "all"
        ? "/dashboard/library"
        : `/dashboard/library?project=${nextProjectId}`,
      { scroll: false }
    );
  };

  const handleSaveFile = useCallback(async () => {
    if (!activeFile || savingFile) return;
    setSavingFile(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${activeFile.project_id}/files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: activeFile.path, content: editorContent }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed saving file.");
        return;
      }
      const key = fileKey(activeFile.project_id, activeFile.path);
      setFiles((prev) =>
        prev.map((f) =>
          fileKey(f.project_id, f.path) === key
            ? {
                ...f,
                content: editorContent,
                language: data.file?.language ?? f.language,
                size_bytes: data.file?.size_bytes ?? editorContent.length,
                updated_at: new Date().toISOString(),
              }
            : f
        )
      );
      setDirtyKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      setNotice(`Saved ${activeFile.path}`);
    } catch {
      setError("Network error while saving file.");
    } finally {
      setSavingFile(false);
    }
  }, [activeFile, editorContent, savingFile]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSaveFile();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSaveFile]);

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFilePath.trim().replace(/^\/+/, "");
    const targetProjectId = selectedProjectId !== "all" ? selectedProjectId : newFileProjectId;
    if (!clean || !targetProjectId) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${targetProjectId}/files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: clean, content: "" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed creating file.");
        return;
      }
      const created: LibraryFileItem = {
        id: `${targetProjectId}__${clean}`,
        project_id: targetProjectId,
        path: data.file?.path ?? clean,
        language: data.file?.language ?? "plaintext",
        content: "",
        size_bytes: 0,
        updated_at: new Date().toISOString(),
      };
      setFiles((prev) =>
        [
          ...prev.filter((f) => fileKey(f.project_id, f.path) !== fileKey(created.project_id, created.path)),
          created,
        ].sort((a, b) => a.path.localeCompare(b.path))
      );
      setActiveKey(fileKey(created.project_id, created.path));
      setEditorContent("");
      setNewFilePath("");
      setShowNewFileInput(false);
      setNotice(`Created ${created.path}`);
      router.refresh();
    } catch {
      setError("Network error while creating file.");
    }
  };

  const handleRenameFile = async (file: LibraryFileItem) => {
    const nextPath = window.prompt("Rename file path:", file.path)?.trim().replace(/^\/+/, "");
    if (!nextPath || nextPath === file.path) return;
    setError(null);
    setNotice(null);
    const currentText =
      fileKey(file.project_id, file.path) === activeKey ? editorContent : file.content;
    const res = await fetch(`/api/projects/${file.project_id}/files`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: nextPath,
        content: currentText,
        renameFrom: file.path,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed renaming file.");
      return;
    }
    const oldKey = fileKey(file.project_id, file.path);
    const newPath = data.file?.path ?? nextPath;
    setFiles((prev) =>
      prev
        .map((f) =>
          fileKey(f.project_id, f.path) === oldKey
            ? {
                ...f,
                path: newPath,
                language: data.file?.language ?? f.language,
                content: currentText,
                updated_at: new Date().toISOString(),
              }
            : f
        )
        .sort((a, b) => a.path.localeCompare(b.path))
    );
    if (activeKey === oldKey) {
      setActiveKey(fileKey(file.project_id, newPath));
    }
    setNotice(`Renamed to ${newPath}`);
    router.refresh();
  };

  const handleDeleteFile = async (file: LibraryFileItem) => {
    if (!window.confirm(`Delete "${file.path}" from ${projectMap.get(file.project_id)?.name ?? "project"}?`)) {
      return;
    }
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/projects/${file.project_id}/files`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: file.path }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed deleting file.");
      return;
    }
    const key = fileKey(file.project_id, file.path);
    const remaining = files.filter((f) => fileKey(f.project_id, f.path) !== key);
    setFiles(remaining);
    setDirtyKeys((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    if (activeKey === key) {
      const fallback = remaining.find(
        (f) => selectedProjectId === "all" || f.project_id === selectedProjectId
      );
      setActiveKey(fallback ? fileKey(fallback.project_id, fallback.path) : "");
      setEditorContent(fallback ? fallback.content : "");
    }
    setNotice(`Deleted ${file.path}`);
    router.refresh();
  };

  const handleDownloadActiveFile = () => {
    if (!activeFile) return;
    const blob = new Blob([editorContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = activeFile.path.split("/").pop() || "file.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const activeProject = activeFile ? projectMap.get(activeFile.project_id) : null;
  const selectedProject =
    selectedProjectId !== "all" ? projectMap.get(selectedProjectId) : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="border-b border-[#E5E7EB] pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / LIBRARY · PROJECT FILES &amp; LOCALHOST DISK
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#111827] flex items-center gap-2.5">
            <Library className="w-7 h-7 text-[#111827]" />
            Library
          </h1>
          <p className="text-xs text-[#6B7280] mt-1">
            Browse, search, edit, rename, create, and download every source file stored across your projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={(e) => handleProjectChange(e.target.value)}
            aria-label="Filter library by project"
            className="rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#111827] focus:outline-none focus:border-[#111827]"
          >
            <option value="all">All Projects ({files.length} files)</option>
            {projects.map((p) => {
              const count = files.filter((f) => f.project_id === p.id).length;
              return (
                <option key={p.id} value={p.id}>
                  {p.name} ({count})
                </option>
              );
            })}
          </select>

          {selectedProject && (
            <>
              <Link
                href={`/dashboard/projects/${selectedProject.id}/builder`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] px-3.5 py-2 text-xs font-medium text-[#111827]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Open AI Studio
              </Link>
              <a
                href={`/api/projects/${selectedProject.id}/export`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] px-3.5 py-2 text-xs font-medium text-[#111827]"
              >
                <Archive className="w-3.5 h-3.5" />
                Export ZIP
              </a>
            </>
          )}

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void refreshFiles()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] disabled:opacity-50 px-3.5 py-2 text-xs font-medium text-[#111827] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl p-3 border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl p-3 border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {projects.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E5E7EB] p-12 text-center space-y-4">
          <Library className="w-10 h-10 text-[#9CA3AF] mx-auto" />
          <h2 className="text-lg font-semibold text-[#111827]">No Projects Yet</h2>
          <p className="text-xs text-[#6B7280] max-w-md mx-auto">
            Create your first project to populate your file library with generated frontend, backend, and database files.
          </p>
          <Link
            href="/dashboard/projects/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white px-5 py-2.5 text-xs font-medium"
          >
            Create Project
          </Link>
        </div>
      ) : (
        <section className="rounded-3xl bg-white border border-[#E5E7EB] shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex flex-col min-h-[680px] md:h-[calc(100dvh-225px)] md:min-h-[540px] overflow-hidden">
          {/* Toolbar */}
          <div className="px-4 py-2.5 border-b border-[#F3F4F6] bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {rightTab === "files" && (
                <button
                  type="button"
                  onClick={() => setShowFileTree((v) => !v)}
                  className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  title={showFileTree ? "Hide file list bar" : "Show file list bar"}
                >
                  {showFileTree ? (
                    <PanelLeftClose className="w-3.5 h-3.5" />
                  ) : (
                    <PanelLeftOpen className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              <div className="flex items-center gap-1 bg-[#F3F4F6] rounded-full p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setRightTab("files")}
                  className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                    rightTab === "files"
                      ? "bg-white text-[#111827] shadow-2xs"
                      : "text-[#6B7280]"
                  }`}
                >
                  Files ({scopedFiles.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRightTab("localhost");
                    if (selectedProjectId !== "all") {
                      void loadLocalhostStatus(selectedProjectId);
                    }
                  }}
                  className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                    rightTab === "localhost"
                      ? "bg-white text-[#111827] shadow-2xs"
                      : "text-[#6B7280]"
                  }`}
                >
                  Localhost Disk ({localhostState?.filesOnDisk.length ?? 0})
                </button>
              </div>
            </div>

            {rightTab === "files" && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowNewFileInput((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] text-[11px] font-medium cursor-pointer"
                  title="Create new file"
                >
                  <FilePlus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New File</span>
                </button>
                <button
                  type="button"
                  disabled={!activeFile}
                  onClick={handleDownloadActiveFile}
                  className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] disabled:opacity-40 cursor-pointer"
                  title="Download active file"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveFile()}
                  disabled={!activeFile || savingFile}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white text-[11px] font-medium cursor-pointer transition-colors"
                >
                  <Save className="w-3 h-3" />
                  <span>{savingFile ? "Saving" : "Save"}</span>
                </button>
              </div>
            )}
          </div>

          {rightTab === "localhost" ? (
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {selectedProjectId === "all" ? (
                <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FAFAFB] p-8 text-center space-y-2">
                  <FolderOpen className="w-7 h-7 text-[#9CA3AF] mx-auto" />
                  <p className="font-semibold text-[#111827]">Select a specific project</p>
                  <p className="text-[#6B7280]">
                    Choose a project from the dropdown above to inspect its materialized Localhost Disk workspace and server logs.
                  </p>
                </div>
              ) : localhostState?.supported === false ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                  {localhostState.reason}
                </div>
              ) : (
                <>
                  <div className="rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#111827] flex items-center gap-1.5">
                        <FolderOpen className="w-4 h-4 text-[#6B7280]" />
                        Disk Workspace Path
                      </span>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          localhostState?.running
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-[#F3F4F6] text-[#6B7280]"
                        }`}
                      >
                        {localhostState?.running ? `PORT ${localhostState.port}` : "IDLE"}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[#4B5563] break-all">
                      {localhostState?.workspaceDir ||
                        "Not materialized yet — run this project on Localhost from AI Studio."}
                    </p>
                    {localhostState?.url && (
                      <a
                        href={localhostState.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-indigo-600 font-mono text-[11px] hover:underline"
                      >
                        {localhostState.url}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#374151]">
                      Materialized Files on Localhost Disk ({localhostState?.filesOnDisk.length ?? 0})
                    </p>
                    <div className="rounded-2xl border border-[#E5E7EB] divide-y divide-[#F3F4F6] max-h-64 overflow-y-auto font-mono text-[11px]">
                      {(localhostState?.filesOnDisk ?? []).length === 0 ? (
                        <p className="p-3 text-[#9CA3AF]">No files written to disk yet.</p>
                      ) : (
                        (localhostState?.filesOnDisk ?? []).map((df) => (
                          <div key={df.path} className="px-3 py-2 flex items-center justify-between">
                            {localhostState?.url ? (
                              <a
                                href={`${localhostState.url}/files/${df.path}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#111827] hover:underline truncate"
                              >
                                {df.path}
                              </a>
                            ) : (
                              <span className="truncate text-[#374151]">{df.path}</span>
                            )}
                            <span className="text-[#9CA3AF] shrink-0 ml-2">
                              {formatBytes(df.sizeBytes)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#111827] text-[#E5E7EB] p-3.5 font-mono text-[10px] space-y-1 max-h-52 overflow-y-auto">
                    <p className="text-[#9CA3AF] flex items-center gap-1.5 mb-1">
                      <Terminal className="w-3 h-3" />
                      Localhost Server Logs
                    </p>
                    {(localhostState?.logs ?? []).length === 0 ? (
                      <p className="text-[#6B7280]">Server logs appear here once started.</p>
                    ) : (
                      (localhostState?.logs ?? []).map((line, i) => (
                        <p key={i} className="break-all">
                          {line}
                        </p>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              {showNewFileInput && (
                <form
                  onSubmit={handleCreateFile}
                  className="p-3 border-b border-[#F3F4F6] bg-[#FAFAFB] flex flex-wrap items-center gap-2"
                >
                  {selectedProjectId === "all" && (
                    <select
                      value={newFileProjectId}
                      onChange={(e) => setNewFileProjectId(e.target.value)}
                      className="rounded-full bg-white border border-[#E5E7EB] px-3 py-1.5 text-[11px] font-medium"
                      aria-label="Target project for new file"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    value={newFilePath}
                    onChange={(e) => setNewFilePath(e.target.value)}
                    placeholder="src/components/Widget.tsx"
                    className="flex-1 min-w-[200px] rounded-full bg-white border border-[#E5E7EB] px-3.5 py-1.5 text-xs font-mono focus:outline-none focus:border-[#111827]"
                  />
                  <button
                    type="submit"
                    className="rounded-full bg-[#111827] hover:bg-[#1F2937] text-white px-4 py-1.5 text-[11px] font-medium cursor-pointer"
                  >
                    Create
                  </button>
                </form>
              )}

              <div className="grid grid-cols-12 flex-1 min-h-0">
                {/* File Tree Pane */}
                {showFileTree && (
                  <div className="col-span-12 md:col-span-4 lg:col-span-3 border-b md:border-b-0 md:border-r border-[#F3F4F6] flex flex-col max-h-[260px] md:max-h-none min-h-0 bg-[#FAFAFB]">
                    <div className="p-2.5 border-b border-[#F3F4F6] space-y-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#9CA3AF]" />
                        <input
                          type="text"
                          value={fileSearch}
                          onChange={(e) => setFileSearch(e.target.value)}
                          placeholder="Filter files..."
                          className="w-full rounded-full bg-white border border-[#E5E7EB] pl-8 pr-3 py-1.5 text-[11px] font-mono focus:outline-none focus:border-[#111827]"
                        />
                      </div>

                      {availableLanguages.length > 1 && (
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => setLangFilter("all")}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer ${
                              langFilter === "all"
                                ? "bg-[#111827] text-white"
                                : "bg-white border border-[#E5E7EB] text-[#6B7280] hover:text-[#111827]"
                            }`}
                          >
                            all
                          </button>
                          {availableLanguages.map((lang) => (
                            <button
                              key={lang}
                              type="button"
                              onClick={() => setLangFilter(lang)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono cursor-pointer ${
                                langFilter === lang
                                  ? "bg-[#111827] text-white"
                                  : "bg-white border border-[#E5E7EB] text-[#6B7280] hover:text-[#111827]"
                              }`}
                            >
                              {lang}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-2 space-y-1">
                      {filteredFiles.length === 0 ? (
                        <p className="p-4 text-[11px] text-[#9CA3AF] text-center">
                          No matching files.
                        </p>
                      ) : (
                        filteredFiles.map((file) => {
                          const key = fileKey(file.project_id, file.path);
                          const isActive = key === activeKey;
                          const isDirty = dirtyKeys.has(key);
                          const ownerProject = projectMap.get(file.project_id);
                          return (
                            <div
                              key={key}
                              onClick={() => selectFile(file)}
                              className={`group flex items-start justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                                isActive
                                  ? "bg-[#111827] text-white"
                                  : "hover:bg-white text-[#374151]"
                              }`}
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5 font-mono text-[11px]">
                                  <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                                  <span className="truncate">{file.path}</span>
                                  {isDirty && <span className="text-amber-400">●</span>}
                                </div>
                                <div
                                  className={`flex items-center gap-1.5 text-[10px] ${
                                    isActive ? "text-white/70" : "text-[#6B7280]"
                                  }`}
                                >
                                  {selectedProjectId === "all" && ownerProject && (
                                    <span className="truncate max-w-[110px]">
                                      {ownerProject.name} ·
                                    </span>
                                  )}
                                  <span className="uppercase">{file.language}</span>
                                  <span>· {formatBytes(file.size_bytes ?? file.content.length)}</span>
                                </div>
                              </div>

                              <div className="hidden group-hover:flex items-center gap-1 shrink-0 pt-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleRenameFile(file);
                                  }}
                                  title="Rename"
                                  className="hover:text-amber-300 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDeleteFile(file);
                                  }}
                                  title="Delete"
                                  className="hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Monaco Editor Pane */}
                <div
                  className={`${
                    showFileTree ? "col-span-12 md:col-span-8 lg:col-span-9" : "col-span-12"
                  } flex flex-col min-h-0 bg-[#1e1e1e]`}
                >
                  <div className="px-4 py-2 bg-[#111827] text-[#E5E7EB] text-[11px] font-mono flex items-center justify-between gap-3 border-b border-white/10">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate">{activeFile?.path || "No file selected"}</span>
                      {activeProject && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/80 shrink-0">
                          {activeProject.name}
                        </span>
                      )}
                    </div>
                    <span className="uppercase text-[10px] text-white/70 shrink-0">
                      {activeFile?.language ?? "plaintext"}
                    </span>
                  </div>

                  <div className="flex-1 min-h-[380px] md:min-h-0">
                    {activeFile ? (
                      <MonacoEditor
                        height="100%"
                        path={toMonacoModelPath(activeFile.path)}
                        language={getMonacoLanguage(activeFile.path, activeFile.language)}
                        value={editorContent}
                        theme="vs-dark"
                        beforeMount={(monaco) => {
                          monacoRef.current = monaco;
                          configureMonacoDefaults(monaco);
                          syncMonacoWorkspaceLibs(monaco, activeProjectFiles, activeFile.path);
                        }}
                        onMount={(_editor, monaco) => {
                          monacoRef.current = monaco;
                          configureMonacoDefaults(monaco);
                          syncMonacoWorkspaceLibs(monaco, activeProjectFiles, activeFile.path);
                        }}
                        onChange={(val) => {
                          const next = val ?? "";
                          setEditorContent(next);
                          setDirtyKeys((prev) =>
                            new Set(prev).add(fileKey(activeFile.project_id, activeFile.path))
                          );
                        }}
                        options={{
                          minimap: { enabled: false },
                          fontSize: 12,
                          wordWrap: "on",
                          automaticLayout: true,
                          scrollBeyondLastLine: false,
                          tabSize: 2,
                        }}
                      />
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-[#9CA3AF]">
                        Select a file from the Library list or create a new file.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
