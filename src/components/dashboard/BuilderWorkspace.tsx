"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Send,
  Square,
  Plus,
  Paperclip,
  Image as ImageIcon,
  Monitor,
  Tablet,
  Smartphone,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  FilePlus,
  Trash2,
  Edit3,
  Save,
  Search,
  Bot,
  CheckCircle2,
  Loader2,
  XCircle,
  FolderOpen,
  FileCode2,
  ShieldCheck,
} from "lucide-react";
import { SELECTABLE_MODEL_OPTIONS } from "@/lib/ai/models";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center text-xs font-mono-label text-[#5C5953]">
      Loading Monaco Editor...
    </div>
  ),
});

interface ProjectFile {
  id?: string;
  path: string;
  language: string;
  content: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  model_used?: string | null;
  attachments?: Array<{ name: string; mimeType: string }>;
  created_at?: string;
}

interface AttachmentPayload {
  name: string;
  mimeType: string;
  textContent?: string;
  base64Data?: string;
}

interface AgentStepState {
  agent: string;
  status: "running" | "completed" | "failed";
  summary: string;
}

interface BuilderWorkspaceProps {
  projectId: string;
  projectName: string;
  preferredModel: string;
  initialPrompt?: string;
  editorOnly?: boolean;
}

export default function BuilderWorkspace({
  projectId,
  projectName,
  preferredModel,
  initialPrompt,
  editorOnly = false,
}: BuilderWorkspaceProps) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [activeFilePath, setActiveFilePath] = useState<string>("");
  const [editorContent, setEditorContent] = useState<string>("");
  const [dirtyPaths, setDirtyPaths] = useState<Set<string>>(new Set());
  const [fileSearch, setFileSearch] = useState("");
  const [newFilePath, setNewFilePath] = useState("");
  const [showNewFileInput, setShowNewFileInput] = useState(false);

  const [conversationId, setConversationId] = useState<string>("");
  const [conversations, setConversations] = useState<Array<{ id: string; title: string }>>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = useState("");
  const [model, setModel] = useState(preferredModel || "gemini-4-hydrogen");
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);

  const [streaming, setStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState("");
  const [agentStates, setAgentStates] = useState<AgentStepState[]>([]);
  const [streamError, setStreamError] = useState<string | null>(null);

  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewNonce, setPreviewNonce] = useState<number>(1);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [compileErrors, setCompileErrors] = useState<
    Array<{ file: string; line: number; text: string }>
  >([]);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [savingFile, setSavingFile] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const autoPromptTriggered = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const loadFiles = useCallback(
    async (selectPath?: string) => {
      const res = await fetch(`/api/projects/${projectId}/files`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { files: ProjectFile[] };
      setFiles(data.files);
      const target =
        (selectPath && data.files.find((f) => f.path === selectPath)) ||
        data.files.find((f) => f.path === activeFilePath) ||
        data.files.find((f) => f.path === "src/App.tsx") ||
        data.files[0];

      if (target) {
        setActiveFilePath(target.path);
        setEditorContent(target.content);
      }
    },
    [projectId, activeFilePath]
  );

  const loadDiagnostics = useCallback(async () => {
    setPreviewLoading(true);
    setRuntimeError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/preview?mode=diagnostics`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = (await res.json()) as {
          errors: Array<{ file: string; line: number; text: string }>;
        };
        setCompileErrors(d.errors ?? []);
      }
    } finally {
      setPreviewNonce(Date.now());
      setPreviewLoading(false);
    }
  }, [projectId]);

  const loadConversation = useCallback(
    async (convId?: string) => {
      const qs = convId ? `?conversationId=${convId}` : "";
      const res = await fetch(`/api/projects/${projectId}/builder${qs}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setConversations(data.conversations ?? []);
      if (data.activeConversation?.id) {
        setConversationId(data.activeConversation.id);
      }
      setMessages(data.messages ?? []);
    },
    [projectId]
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      void loadFiles();
      void loadConversation();
      void loadDiagnostics();
    });
    return () => {
      active = false;
    };
  }, [loadFiles, loadConversation, loadDiagnostics]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "buildora:preview-error") {
        setRuntimeError(String(event.data.message || "Preview runtime error"));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamedText]);

  const handleSaveFile = useCallback(
    async (pathToSave = activeFilePath, contentToSave = editorContent) => {
      if (!pathToSave) return;
      setSavingFile(true);
      try {
        const res = await fetch(`/api/projects/${projectId}/files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: pathToSave, content: contentToSave }),
        });
        if (res.ok) {
          setDirtyPaths((prev) => {
            const next = new Set(prev);
            next.delete(pathToSave);
            return next;
          });
          setFiles((prev) =>
            prev.map((f) =>
              f.path === pathToSave ? { ...f, content: contentToSave } : f
            )
          );
          await loadDiagnostics();
        }
      } finally {
        setSavingFile(false);
      }
    },
    [activeFilePath, editorContent, projectId, loadDiagnostics]
  );

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFilePath.trim().replace(/^\/+/, "");
    if (!cleaned) return;
    await fetch(`/api/projects/${projectId}/files`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: cleaned, content: "" }),
    });
    setNewFilePath("");
    setShowNewFileInput(false);
    await loadFiles(cleaned);
  };

  const handleRenameFile = async (oldPath: string) => {
    const nextPath = window.prompt("Rename file path to:", oldPath);
    if (!nextPath || nextPath.trim() === oldPath) return;
    const file = files.find((f) => f.path === oldPath);
    await fetch(`/api/projects/${projectId}/files`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: nextPath.trim(),
        content: oldPath === activeFilePath ? editorContent : file?.content ?? "",
        renameFrom: oldPath,
      }),
    });
    await loadFiles(nextPath.trim());
    await loadDiagnostics();
  };

  const handleDeleteFile = async (targetPath: string) => {
    if (!window.confirm(`Delete ${targetPath}?`)) return;
    await fetch(`/api/projects/${projectId}/files`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: targetPath }),
    });
    await loadFiles();
    await loadDiagnostics();
  };

  const handleAttachmentPick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "file" | "image"
  ) => {
    const list = Array.from(e.target.files ?? []);
    const next: AttachmentPayload[] = [];

    for (const file of list) {
      if (kind === "image" || file.type.startsWith("image/")) {
        const b64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = String(reader.result ?? "");
            resolve(res.split(",")[1] ?? "");
          };
          reader.readAsDataURL(file);
        });
        next.push({ name: file.name, mimeType: file.type || "image/png", base64Data: b64 });
      } else {
        const text = await file.text();
        next.push({
          name: file.name,
          mimeType: file.type || "text/plain",
          textContent: text.slice(0, 60_000),
        });
      }
    }

    setAttachments((prev) => [...prev, ...next]);
    e.target.value = "";
  };

  const sendPrompt = useCallback(
    async (promptText: string) => {
      if (!promptText.trim() || !conversationId || streaming) return;

      setStreamError(null);
      setStreaming(true);
      setStreamedText("");
      setAgentStates([]);

      const userMsg: ChatMessage = {
        id: `local-${Date.now()}`,
        role: "user",
        content: promptText,
        attachments: attachments.map((a) => ({ name: a.name, mimeType: a.mimeType })),
      };
      setMessages((prev) => [...prev, userMsg]);
      const sentAttachments = [...attachments];
      setAttachments([]);
      setPromptInput("");

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch(`/api/projects/${projectId}/builder/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId,
            prompt: promptText,
            model,
            attachments: sentAttachments,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `Request failed (${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const eventMatch = frame.match(/^event:\s*(.+)$/m);
            const dataMatch = frame.match(/^data:\s*(.+)$/m);
            if (!eventMatch || !dataMatch) continue;

            const eventName = eventMatch[1].trim();
            const payload = JSON.parse(dataMatch[1]) as Record<string, unknown>;

            if (eventName === "agent.status") {
              const agent = String(payload.agent ?? "");
              const status = payload.status as "running" | "completed" | "failed";
              const summary = String(payload.summary ?? "");
              setAgentStates((prev) => {
                const idx = prev.findIndex((s) => s.agent === agent);
                if (idx === -1) return [...prev, { agent, status, summary }];
                const copy = [...prev];
                copy[idx] = { agent, status, summary };
                return copy;
              });
            } else if (eventName === "token") {
              setStreamedText((prev) => prev + String(payload.text ?? ""));
            } else if (eventName === "file.updated") {
              void loadFiles(String(payload.path ?? ""));
            } else if (eventName === "error") {
              setStreamError(String(payload.message ?? "AI streaming error"));
            } else if (eventName === "done") {
              const text = String(payload.assistantText ?? "");
              setMessages((prev) => [
                ...prev,
                {
                  id: `ast-${Date.now()}`,
                  role: "assistant",
                  content: text,
                  model_used: String(payload.modelUsed ?? model),
                },
              ]);
              setStreamedText("");
              await loadFiles();
              await loadDiagnostics();
            }
          }
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          setStreamError("Generation stopped by user.");
        } else {
          setStreamError(err instanceof Error ? err.message : "Failed to run AI builder.");
        }
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [conversationId, streaming, attachments, projectId, model, loadFiles, loadDiagnostics]
  );

  useEffect(() => {
    if (
      initialPrompt &&
      conversationId &&
      !autoPromptTriggered.current &&
      messages.length === 0
    ) {
      autoPromptTriggered.current = true;
      void sendPrompt(initialPrompt);
    }
  }, [initialPrompt, conversationId, messages.length, sendPrompt]);

  const handleNewConversation = async () => {
    const res = await fetch(`/api/projects/${projectId}/builder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      const data = await res.json();
      await loadConversation(data.conversation.id);
    }
  };

  const filteredFiles = files.filter((f) =>
    f.path.toLowerCase().includes(fileSearch.toLowerCase())
  );
  const currentFile = files.find((f) => f.path === activeFilePath);

  const viewportWidth =
    viewport === "mobile" ? "390px" : viewport === "tablet" ? "768px" : "100%";

  return (
    <div className="space-y-3">
      {/* WORKSPACE HEADER BAR */}
      <div className="bg-[#F6F4EF] border border-[#141414]/15 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / {editorOnly ? "CODE WORKSPACE" : "AI WEBSITE BUILDER"}
          </span>
          <h1 className="font-display text-xl font-bold uppercase tracking-tight">
            {projectName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/database`}
            className="px-2.5 py-1.5 border border-[#141414]/20 font-mono-label text-[10px] uppercase tracking-[0.12em] hover:bg-[#141414] hover:text-white transition-colors"
          >
            Database
          </Link>
          <Link
            href={`/dashboard/security`}
            className="px-2.5 py-1.5 border border-[#141414]/20 font-mono-label text-[10px] uppercase tracking-[0.12em] hover:bg-[#141414] hover:text-white transition-colors inline-flex items-center gap-1"
          >
            <ShieldCheck className="w-3 h-3" />
            Security
          </Link>
          <Link
            href={`/dashboard/deployments`}
            className="px-3 py-1.5 bg-[#6F0D10] text-white font-mono-label text-[10px] uppercase tracking-[0.12em] hover:bg-[#891115] transition-colors"
          >
            Deploy
          </Link>
        </div>
      </div>

      {/* 3-PANEL STUDIO LAYOUT (or 2-panel in editorOnly mode) */}
      <div
        className={`grid grid-cols-1 ${
          editorOnly ? "xl:grid-cols-12" : "xl:grid-cols-12"
        } gap-3 min-h-[76vh]`}
      >
        {/* LEFT PANEL — AI CHAT */}
        {!editorOnly && (
          <section className="xl:col-span-4 bg-[#F6F4EF] border border-[#141414]/15 flex flex-col h-[78vh]">
            <div className="px-4 py-3 border-b border-[#141414]/12 flex items-center justify-between gap-2 bg-[#EFECE6]">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#6F0D10]" />
                <span className="font-mono-label text-[11px] uppercase tracking-[0.14em] font-semibold">
                  AI Architect Chat
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={conversationId}
                  onChange={(e) => void loadConversation(e.target.value)}
                  className="bg-white border border-[#141414]/20 text-[10px] font-mono px-1.5 py-1 max-w-[120px] truncate"
                  aria-label="Conversation history"
                >
                  {conversations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => void handleNewConversation()}
                  className="p-1.5 border border-[#141414]/20 bg-white hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
                  title="New conversation"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {messages.length === 0 && !streaming && (
                <div className="border border-dashed border-[#141414]/20 p-4 space-y-2 bg-[#EFECE6]/50">
                  <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#6F0D10]">
                    Ready to Build
                  </p>
                  <p className="text-[#4A4843] leading-relaxed">
                    Describe what you want to create or modify. Specialized Planner, Database,
                    Backend, Frontend, Testing, and Security agents will execute your request and
                    start the live preview.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setPromptInput(
                        "Create a cybersecurity dashboard with login, registration, user management and a database."
                      )
                    }
                    className="text-[11px] font-mono text-[#0D343E] underline text-left cursor-pointer"
                  >
                    Try: &quot;Create a cybersecurity dashboard with login, registration, user
                    management and a database.&quot;
                  </button>
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 border ${
                    m.role === "user"
                      ? "bg-[#0D343E] text-[#EFECE6] border-[#0D343E] ml-6"
                      : "bg-white text-[#141414] border-[#141414]/15 mr-4"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5 font-mono-label text-[9px] uppercase opacity-70">
                    <span>{m.role === "user" ? "YOU" : `BUILDORA (${m.model_used || model})`}</span>
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                  {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.attachments.map((att, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-mono px-1.5 py-0.5 bg-white/15 border border-white/20"
                        >
                          {att.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Active Agent Pipeline Telemetry */}
              {agentStates.length > 0 && (
                <div className="border border-[#141414]/15 bg-[#EFECE6] p-3 space-y-2">
                  <p className="font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#6F0D10]">
                    Specialized Agent Execution
                  </p>
                  {agentStates.map((st) => (
                    <div key={st.agent} className="flex items-start gap-2 text-[11px]">
                      {st.status === "running" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D343E] shrink-0 mt-0.5" />
                      ) : st.status === "completed" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-[#6F0D10] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-semibold">{st.agent} Agent:</span>{" "}
                        <span className="text-[#4A4843]">{st.summary}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Live Streaming Buffer */}
              {streamedText && (
                <div className="p-3 border border-[#6F0D10]/30 bg-white mr-4">
                  <div className="font-mono-label text-[9px] uppercase text-[#6F0D10] mb-1">
                    STREAMING LIVE RESPONSE...
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-[11px] max-h-60 overflow-y-auto text-[#141414]">
                    {streamedText}
                  </pre>
                </div>
              )}

              {streamError && (
                <div className="p-3 border border-[#6F0D10] bg-[#6F0D10]/10 text-[#6F0D10] text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Execution Notice</p>
                    <p>{streamError}</p>
                    {streamError.includes("GEMINI_API_KEY") && (
                      <Link
                        href="/dashboard/integrations"
                        className="underline font-mono-label text-[10px] uppercase mt-1 inline-block"
                      >
                        Configure API Key in Integrations →
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Prompt Input Area */}
            <div className="p-3 border-t border-[#141414]/15 bg-[#EFECE6] space-y-2">
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {attachments.map((att, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 bg-white border border-[#141414]/20 px-2 py-0.5 text-[10px] font-mono"
                    >
                      {att.name}
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#6F0D10] cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <textarea
                rows={3}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendPrompt(promptInput);
                  }
                }}
                placeholder="Ask Buildora to generate or modify your app..."
                className="w-full bg-white border border-[#141414]/20 p-2.5 text-xs focus:outline-none focus:border-[#6F0D10] resize-none"
              />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <label
                    className="p-1.5 border border-[#141414]/20 bg-white hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
                    title="Attach source/text file"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => void handleAttachmentPick(e, "file")}
                    />
                  </label>
                  <label
                    className="p-1.5 border border-[#141414]/20 bg-white hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
                    title="Attach UI reference image"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => void handleAttachmentPick(e, "image")}
                    />
                  </label>
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="bg-white border border-[#141414]/20 px-2 py-1 text-[10px] font-mono"
                    aria-label="Select AI Model"
                  >
                    {SELECTABLE_MODEL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {streaming ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="inline-flex items-center gap-1.5 bg-[#141414] text-white px-3.5 py-2 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    STOP
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!promptInput.trim()}
                    onClick={() => void sendPrompt(promptInput)}
                    className="inline-flex items-center gap-1.5 bg-[#6F0D10] hover:bg-[#891115] disabled:opacity-40 text-white px-4 py-2 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer"
                  >
                    <span>RUN AI</span>
                    <Send className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* CENTER PANEL — LIVE PREVIEW */}
        {!editorOnly && (
          <section className="xl:col-span-4 bg-[#141414] text-[#EFECE6] border border-[#141414] flex flex-col h-[78vh]">
            <div className="px-3 py-2.5 bg-[#0D343E] border-b border-white/15 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setViewport("desktop")}
                  className={`p-1.5 cursor-pointer ${
                    viewport === "desktop" ? "bg-[#6F0D10] text-white" : "text-white/70 hover:text-white"
                  }`}
                  title="Desktop viewport"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewport("tablet")}
                  className={`p-1.5 cursor-pointer ${
                    viewport === "tablet" ? "bg-[#6F0D10] text-white" : "text-white/70 hover:text-white"
                  }`}
                  title="Tablet viewport"
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewport("mobile")}
                  className={`p-1.5 cursor-pointer ${
                    viewport === "mobile" ? "bg-[#6F0D10] text-white" : "text-white/70 hover:text-white"
                  }`}
                  title="Mobile viewport"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 mx-1 bg-black/35 border border-white/15 px-2.5 py-1 text-[10px] font-mono truncate text-white/80">
                /preview/{projectId}
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => void loadDiagnostics()}
                  className="p-1.5 border border-white/20 hover:bg-white hover:text-[#141414] transition-colors cursor-pointer"
                  title="Refresh live preview"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${previewLoading ? "animate-spin" : ""}`} />
                </button>
                <Link
                  href={`/preview/${projectId}`}
                  target="_blank"
                  className="p-1.5 border border-white/20 hover:bg-white hover:text-[#141414] transition-colors"
                  title="Open preview in new tab"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {(compileErrors.length > 0 || runtimeError) && (
              <div className="bg-[#6F0D10] text-white px-3 py-2 text-[11px] font-mono space-y-1 max-h-28 overflow-y-auto">
                {runtimeError && <p>Runtime Error: {runtimeError}</p>}
                {compileErrors.map((err, idx) => (
                  <p key={idx}>
                    {err.file}:{err.line} — {err.text}
                  </p>
                ))}
              </div>
            )}

            <div className="flex-1 bg-[#1E1F24] flex items-center justify-center overflow-auto p-2">
              <iframe
                key={previewNonce}
                src={`/api/projects/${projectId}/preview?ts=${previewNonce}`}
                title="Live Application Preview"
                sandbox="allow-scripts allow-forms allow-modals"
                style={{ width: viewportWidth, height: "100%" }}
                className="bg-white border-0 shadow-2xl transition-all duration-300"
              />
            </div>
          </section>
        )}

        {/* RIGHT PANEL — PROJECT FILES & MONACO EDITOR */}
        <section
          className={`${
            editorOnly ? "xl:col-span-12" : "xl:col-span-4"
          } bg-[#F6F4EF] border border-[#141414]/15 flex flex-col h-[78vh]`}
        >
          <div className="px-3 py-2.5 border-b border-[#141414]/15 bg-[#EFECE6] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#0D343E]" />
              <span className="font-mono-label text-[11px] uppercase tracking-[0.14em] font-semibold">
                Files ({files.length})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowNewFileInput((v) => !v)}
                className="p-1.5 border border-[#141414]/20 bg-white hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
                title="Create new file"
              >
                <FilePlus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => void handleSaveFile()}
                disabled={!activeFilePath || savingFile}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#141414] hover:bg-[#6F0D10] disabled:opacity-40 text-white font-mono-label text-[10px] uppercase tracking-[0.12em] cursor-pointer transition-colors"
              >
                <Save className="w-3 h-3" />
                <span>{savingFile ? "SAVING" : "SAVE"}</span>
              </button>
            </div>
          </div>

          {showNewFileInput && (
            <form
              onSubmit={handleCreateFile}
              className="p-2 border-b border-[#141414]/15 bg-white flex gap-1.5"
            >
              <input
                type="text"
                value={newFilePath}
                onChange={(e) => setNewFilePath(e.target.value)}
                placeholder="src/components/Widget.tsx"
                className="flex-1 border border-[#141414]/20 px-2 py-1 text-xs font-mono focus:outline-none"
              />
              <button
                type="submit"
                className="bg-[#6F0D10] text-white px-3 py-1 font-mono-label text-[10px] uppercase cursor-pointer"
              >
                Create
              </button>
            </form>
          )}

          <div className="grid grid-cols-12 flex-1 min-h-0">
            {/* File Tree */}
            <div className="col-span-5 border-r border-[#141414]/15 flex flex-col min-h-0 bg-[#EFECE6]/60">
              <div className="p-2 border-b border-[#141414]/10 relative">
                <Search className="w-3 h-3 absolute left-4 top-4 text-[#76726A]" />
                <input
                  type="text"
                  value={fileSearch}
                  onChange={(e) => setFileSearch(e.target.value)}
                  placeholder="Filter files..."
                  className="w-full bg-white border border-[#141414]/15 pl-6 pr-2 py-1 text-[11px] font-mono focus:outline-none"
                />
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[#141414]/5">
                {filteredFiles.length === 0 ? (
                  <p className="p-3 text-[11px] text-[#5C5953]">No files yet.</p>
                ) : (
                  filteredFiles.map((file) => {
                    const isActive = file.path === activeFilePath;
                    const isDirty = dirtyPaths.has(file.path);
                    return (
                      <div
                        key={file.path}
                        className={`group flex items-center justify-between px-2.5 py-2 text-[11px] font-mono cursor-pointer ${
                          isActive
                            ? "bg-[#0D343E] text-[#EFECE6]"
                            : "hover:bg-[#141414]/5 text-[#141414]"
                        }`}
                        onClick={() => {
                          setActiveFilePath(file.path);
                          setEditorContent(file.content);
                        }}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FileCode2 className="w-3 h-3 shrink-0 opacity-75" />
                          <span className="truncate">{file.path}</span>
                          {isDirty && <span className="text-amber-400">●</span>}
                        </div>
                        <div className="hidden group-hover:flex items-center gap-1 shrink-0 ml-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRenameFile(file.path);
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
                              void handleDeleteFile(file.path);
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

            {/* Monaco Editor Pane */}
            <div className="col-span-7 flex flex-col min-h-0 bg-[#1e1e1e]">
              <div className="px-3 py-1.5 bg-[#141414] text-[#EFECE6]/80 text-[10px] font-mono flex items-center justify-between border-b border-white/10">
                <span className="truncate">{activeFilePath || "No file selected"}</span>
                <span className="uppercase">{currentFile?.language ?? "plaintext"}</span>
              </div>
              <div className="flex-1 min-h-0">
                <MonacoEditor
                  height="100%"
                  language={currentFile?.language || "typescript"}
                  value={editorContent}
                  theme="vs-dark"
                  onChange={(val) => {
                    const next = val ?? "";
                    setEditorContent(next);
                    if (activeFilePath) {
                      setDirtyPaths((prev) => new Set(prev).add(activeFilePath));
                    }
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
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
