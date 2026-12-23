"use client";

import React, { useState, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowUp,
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
  Globe,
  Play,
  Terminal,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  PanelTopOpen,
} from "lucide-react";
import { SELECTABLE_MODEL_OPTIONS } from "@/lib/ai/models";
import { FourPointStar } from "@/components/home/RevealPrimitives";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center text-xs text-[#9CA3AF]">
      Loading Monaco Editor...
    </div>
  ),
});

interface ProjectFile {
  id?: string;
  path: string;
  language: string;
  content: string;
  size_bytes?: number;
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

const subscribeAutoFailover = (cb: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener("buildora:failover-change", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("buildora:failover-change", cb);
  };
};

const getAutoFailoverSnapshot = () =>
  typeof window === "undefined"
    ? true
    : window.localStorage.getItem("buildora:auto-failover") !== "false";

const getAutoFailoverServerSnapshot = () => true;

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
  const [rightTab, setRightTab] = useState<"files" | "localhost">("files");

  const [conversationId, setConversationId] = useState<string>("");
  const [conversations, setConversations] = useState<Array<{ id: string; title: string }>>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = useState(initialPrompt ?? "");
  const [prevPreferredProp, setPrevPreferredProp] = useState(preferredModel);
  const [model, setModel] = useState(preferredModel || "gemini-3.5-flash-lite");
  if (prevPreferredProp !== preferredModel) {
    setPrevPreferredProp(preferredModel);
    setModel(preferredModel || "gemini-3.5-flash-lite");
  }
  const allowFailover = useSyncExternalStore(
    subscribeAutoFailover,
    getAutoFailoverSnapshot,
    getAutoFailoverServerSnapshot
  );
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);

  const [streaming, setStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState("");
  const [agentStates, setAgentStates] = useState<AgentStepState[]>([]);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [autoSwitchNotice, setAutoSwitchNotice] = useState<string | null>(null);
  const [autoSwitchTarget, setAutoSwitchTarget] = useState<string | null>(null);

  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewNonce, setPreviewNonce] = useState<number>(1);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [compileErrors, setCompileErrors] = useState<
    Array<{ file: string; line: number; text: string }>
  >([]);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [savingFile, setSavingFile] = useState(false);

  const [autoRunLocalhost, setAutoRunLocalhost] = useState(true);
  const [localhostState, setLocalhostState] = useState<LocalhostState | null>(null);
  const [localhostBusy, setLocalhostBusy] = useState(false);

  const [showChatPanel, setShowChatPanel] = useState(true);
  const [showFilesPanel, setShowFilesPanel] = useState(true);
  const [showFileTree, setShowFileTree] = useState(true);
  const [fullWebsiteView, setFullWebsiteView] = useState(false);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const abortRef = useRef<AbortController | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const autostartConsumedRef = useRef(false);

  const loadLocalhostStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/localhost`, { cache: "no-store" });
      if (res.ok) {
        setLocalhostState(await res.json());
      }
    } catch {
      // ignore transient error
    }
  }, [projectId]);

  const runLocalhostAction = useCallback(
    async (action: "start" | "stop" | "restart" | "sync") => {
      setLocalhostBusy(true);
      try {
        const res = await fetch(`/api/projects/${projectId}/localhost`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        if (res.ok) {
          setLocalhostState(await res.json());
        }
      } finally {
        setLocalhostBusy(false);
      }
    },
    [projectId]
  );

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
      void loadLocalhostStatus();
    });
    return () => {
      active = false;
    };
  }, [loadFiles, loadConversation, loadDiagnostics, loadLocalhostStatus]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== previewIframeRef.current?.contentWindow) return;
      if (event.data?.type === "buildora:preview-error") {
        const msg = String(event.data.message || "Preview runtime error");
        if (/MetaMask|chrome-extension|moz-extension|safari-extension|ResizeObserver loop/i.test(msg)) {
          return;
        }
        setRuntimeError(msg);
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
          if (localhostState?.running) {
            void runLocalhostAction("sync");
          }
        }
      } finally {
        setSavingFile(false);
      }
    },
    [
      activeFilePath,
      editorContent,
      projectId,
      loadDiagnostics,
      localhostState?.running,
      runLocalhostAction,
    ]
  );

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFilePath.trim().replace(/^\/+/, "");
    if (!clean) return;
    await handleSaveFile(clean, "// New Buildora source file\n");
    setNewFilePath("");
    setShowNewFileInput(false);
    await loadFiles(clean);
  };

  const handleRenameFile = async (oldPath: string) => {
    const nextPath = window.prompt("Rename file path:", oldPath);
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
    if (localhostState?.running) {
      void runLocalhostAction("sync");
    }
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
    if (localhostState?.running) {
      void runLocalhostAction("sync");
    }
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
    async (promptText: string, overrideModel?: string, overrideAllowFailover?: boolean) => {
      if (!promptText.trim() || !conversationId || streaming) return;
      const modelToUse = overrideModel || model;
      const effectiveAllowFailover = overrideAllowFailover ?? allowFailover;

      setStreamError(null);
      setAutoSwitchNotice(null);
      setAutoSwitchTarget(null);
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
      let receivedTerminalEvent = false;

      const processFrame = async (frame: string) => {
        const eventMatch = frame.match(/^event:\s*(.+)$/m);
        const dataMatch = frame.match(/^data:\s*(.+)$/m);
        if (!eventMatch || !dataMatch) return;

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
        } else if (eventName === "model.switched") {
          const from = String(payload.from ?? "");
          const to = String(payload.to ?? "");
          const reason = String(payload.reason ?? "");
          setAutoSwitchTarget(to || null);
          setAutoSwitchNotice(
            `Used ${to} instead of ${from || modelToUse} for this run (${reason || "primary unavailable"}). Your saved model remains ${modelToUse}.`
          );
        } else if (eventName === "file.updated") {
          const updatedPath = String(payload.path ?? "");
          await loadFiles(updatedPath);
          if (/\.(tsx|jsx|ts|js|html)$/i.test(updatedPath)) {
            void loadDiagnostics();
          }
        } else if (eventName === "error") {
          receivedTerminalEvent = true;
          setStreamError(String(payload.message ?? "AI streaming error"));
        } else if (eventName === "done") {
          receivedTerminalEvent = true;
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
          if (autoRunLocalhost) {
            void runLocalhostAction("start");
          }
        }
      };

      try {
        const res = await fetch(`/api/projects/${projectId}/builder/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId,
            prompt: promptText,
            model: modelToUse,
            allowFailover: effectiveAllowFailover,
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
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() ?? "";
          for (const frame of frames) {
            await processFrame(frame);
          }
        }
        if (buffer.trim()) {
          await processFrame(buffer.trim());
        }

        if (!receivedTerminalEvent) {
          await loadFiles();
          await loadDiagnostics();
          setStreamError(
            "Generation stream ended before completion (likely serverless timeout or connection drop). Any completed files were saved — click Generate Website Now to finish."
          );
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
    [
      conversationId,
      streaming,
      attachments,
      projectId,
      model,
      allowFailover,
      loadFiles,
      loadDiagnostics,
      autoRunLocalhost,
      runLocalhostAction,
    ]
  );

  const handleModelChange = useCallback(
    async (nextModel: string) => {
      setModel(nextModel);
      setAutoSwitchNotice(null);
      setAutoSwitchTarget(null);
      setStreamError(null);
      try {
        await fetch(`/api/projects/${projectId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredModel: nextModel }),
        });
      } catch {
        // Non-fatal persistence retry on next build
      }
    },
    [projectId]
  );

  const toggleAutoFailover = useCallback(() => {
    if (typeof window === "undefined") return;
    const next = !getAutoFailoverSnapshot();
    window.localStorage.setItem("buildora:auto-failover", String(next));
    window.dispatchEvent(new Event("buildora:failover-change"));
  }, []);

  // Safely consume one-time sessionStorage autostart set right before redirect from Create Project
  useEffect(() => {
    if (!conversationId || autostartConsumedRef.current || messages.length > 0 || streaming) {
      return;
    }
    if (typeof window === "undefined") return;
    const key = `buildora:autostart:${projectId}`;
    const queued = sessionStorage.getItem(key);
    if (queued) {
      autostartConsumedRef.current = true;
      sessionStorage.removeItem(key);
      void Promise.resolve().then(() => sendPrompt(queued));
    }
  }, [conversationId, messages.length, projectId, sendPrompt, streaming]);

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

  const hasPreviewEntry = files.some((f) => {
    const clean = f.path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
    return (
      /(^|\/)(index\.html)$/i.test(clean) ||
      (/\.(tsx|jsx|ts|js)$/.test(clean) &&
        !clean.startsWith("api/") &&
        !clean.startsWith("src/app/api/"))
    );
  });

  useEffect(() => {
    const el = previewStageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({ width: rect.width, height: rect.height });
    };
    const timer = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(timer);
      observer.disconnect();
    };
  }, [showChatPanel, showFilesPanel, fullWebsiteView, editorOnly, hasPreviewEntry]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("buildora:studio-fullscreen", { detail: { active: fullWebsiteView } })
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent("buildora:studio-fullscreen", { detail: { active: false } })
      );
    };
  }, [fullWebsiteView]);

  useEffect(() => {
    if (!fullWebsiteView) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullWebsiteView(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullWebsiteView]);

  const targetViewportPx =
    viewport === "mobile" ? 390 : viewport === "tablet" ? 768 : 1280;
  const stagePad = fullWebsiteView ? 0 : 20;
  const availableStageW = Math.max(260, (stageSize.width || 0) - stagePad);
  const availableStageH = Math.max(380, (stageSize.height || 0) - stagePad);
  const previewScale =
    stageSize.width > 0 && availableStageW < targetViewportPx
      ? Math.max(0.28, availableStageW / targetViewportPx)
      : 1;
  const scaledFrameWidth =
    viewport === "desktop" && previewScale === 1
      ? "100%"
      : `${Math.round(targetViewportPx * previewScale)}px`;
  const innerViewportWidth =
    viewport === "desktop" && previewScale === 1 ? "100%" : `${targetViewportPx}px`;
  const innerViewportHeight = `${Math.round(availableStageH / previewScale)}px`;

  const previewColClass =
    !showChatPanel && !showFilesPanel
      ? "xl:col-span-12"
      : !showFilesPanel
      ? "xl:col-span-9"
      : !showChatPanel
      ? "xl:col-span-8"
      : "xl:col-span-5";
  const filesColClass = editorOnly ? "xl:col-span-12" : "xl:col-span-4";
  const panelHeightClass = "h-[calc(100vh-5.25rem)]";

  const visibleCompileErrors = hasPreviewEntry
    ? compileErrors
    : compileErrors.filter((err) => err.file !== "workspace");

  const resumePrompt =
    promptInput.trim() ||
    [...messages].reverse().find((m) => m.role === "user")?.content?.trim() ||
    `Generate a complete, responsive interactive frontend application for "${projectName}" with entry file src/App.tsx.`;

  return (
    <div className={fullWebsiteView ? "" : "space-y-2.5"}>
      {/* Studio Header Bar */}
      {!fullWebsiteView && (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="text-base md:text-lg font-semibold tracking-tight text-[#111827] truncate">
            {projectName}
          </h1>
          <span className="hidden sm:inline text-[11px] text-[#6B7280]">
            · {editorOnly ? "Monaco Editor" : "AI Studio"}
          </span>
          {localhostState?.running && localhostState.url && (
            <a
              href={localhostState.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {localhostState.url}
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("buildora:toggle-topbar"))}
            className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:text-[#111827] inline-flex items-center gap-1 cursor-pointer"
            title="Show or hide top dashboard bar"
          >
            <PanelTopOpen className="w-3 h-3" />
            <span>Top Bar</span>
          </button>
          {!editorOnly && (
            <>
              <button
                type="button"
                onClick={() => setShowChatPanel((v) => !v)}
                className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:text-[#111827] inline-flex items-center gap-1 cursor-pointer"
                title={showChatPanel ? "Hide AI chat panel" : "Show AI chat panel"}
              >
                {showChatPanel ? (
                  <PanelLeftClose className="w-3 h-3" />
                ) : (
                  <PanelLeftOpen className="w-3 h-3" />
                )}
                <span>{showChatPanel ? "Hide Chat" : "Show Chat"}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowFilesPanel((v) => !v)}
                className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:text-[#111827] inline-flex items-center gap-1 cursor-pointer"
                title={showFilesPanel ? "Hide files & code bar" : "Show files & code bar"}
              >
                {showFilesPanel ? (
                  <PanelRightClose className="w-3 h-3" />
                ) : (
                  <PanelRightOpen className="w-3 h-3" />
                )}
                <span>{showFilesPanel ? "Hide Files" : "Show Files"}</span>
              </button>
              <button
                type="button"
                onClick={() => setFullWebsiteView(true)}
                className="rounded-full bg-[#111827] text-white px-3 py-1 text-[11px] font-medium hover:bg-[#1F2937] inline-flex items-center gap-1 cursor-pointer"
                title="View developed website full screen"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Full Website</span>
              </button>
            </>
          )}
          <Link
            href="/dashboard/localhost"
            className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:text-[#111827] inline-flex items-center gap-1"
          >
            <Globe className="w-3 h-3" />
            Localhost
          </Link>
          <Link
            href="/dashboard/database"
            className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:text-[#111827]"
          >
            Database
          </Link>
          <Link
            href="/dashboard/security"
            className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:text-[#111827] inline-flex items-center gap-1"
          >
            <ShieldCheck className="w-3 h-3" />
            Security
          </Link>
          <Link
            href="/dashboard/deployments"
            className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111827] hover:bg-[#F9FAFB]"
          >
            Deploy
          </Link>
        </div>
      </div>
      )}

      {/* 3-PANEL LUMINOUS STUDIO WORKSPACE */}
      <div className={fullWebsiteView ? "" : "grid grid-cols-1 xl:grid-cols-12 gap-3"}>
        {/* LEFT PANEL — AI ARCHITECT CHAT */}
        {!editorOnly && !fullWebsiteView && showChatPanel && (
          <section className={`xl:col-span-3 rounded-3xl bg-white border border-[#E5E7EB] shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex flex-col ${panelHeightClass} overflow-hidden`}>
            <div className="px-4 py-3 border-b border-[#F3F4F6] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#111827]" />
                <span className="text-xs font-semibold text-[#111827]">AI Architect</span>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={conversationId}
                  onChange={(e) => void loadConversation(e.target.value)}
                  className="rounded-full bg-[#F3F4F6] text-[11px] px-2.5 py-1 max-w-[130px] truncate focus:outline-none cursor-pointer"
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
                  className="p-1.5 rounded-full bg-[#F3F4F6] hover:bg-[#111827] hover:text-white transition-colors cursor-pointer"
                  title="New conversation"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
              {messages.length === 0 && !streaming && (
                <div className="py-6 px-3 text-center space-y-4">
                  <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-100 via-rose-100 to-indigo-100 mx-auto">
                    <FourPointStar className="w-5 h-5" color="#9A3412" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">
                      What would you like to build?
                    </p>
                    <p className="text-[11px] text-[#6B7280] mt-1 leading-relaxed">
                      Planner, Database, Backend, Frontend, Testing, and Security agents generate files and launch on localhost automatically.
                    </p>
                  </div>
                  <div className="space-y-2 text-left">
                    {[
                      "Create a cybersecurity dashboard with login, registration, user management and a database.",
                      "Build a sleek SaaS billing & invoice portal with charts, dark/light toggles, and status filters.",
                    ].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setPromptInput(sample)}
                        className="w-full rounded-2xl bg-[#FAFAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] p-3 text-[11px] text-[#374151] text-left cursor-pointer transition-colors"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-2xl ${
                    m.role === "user"
                      ? "bg-[#111827] text-white ml-6"
                      : "bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] mr-3"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1 text-[10px] font-medium opacity-70">
                    <span>{m.role === "user" ? "You" : `Buildora · ${m.model_used || model}`}</span>
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                  {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.attachments.map((att, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/15"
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
                <div className="rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Agent Pipeline
                  </p>
                  {agentStates.map((st) => (
                    <div key={st.agent} className="flex items-start gap-2 text-[11px]">
                      {st.status === "running" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0 mt-0.5" />
                      ) : st.status === "completed" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-semibold text-[#111827]">{st.agent}:</span>{" "}
                        <span className="text-[#6B7280]">{st.summary}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Live Streaming Buffer */}
              {streamedText && (
                <div className="rounded-2xl p-3 border border-indigo-200 bg-indigo-50/40 mr-3">
                  <div className="text-[10px] font-semibold text-indigo-700 mb-1">
                    Generating code...
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-[11px] max-h-56 overflow-y-auto text-[#111827]">
                    {streamedText}
                  </pre>
                </div>
              )}

              {autoSwitchNotice && (
                <div className="rounded-2xl p-2.5 border border-amber-200 bg-amber-50 text-amber-900 text-[11px] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                    <span>{autoSwitchNotice}</span>
                  </div>
                  {autoSwitchTarget && autoSwitchTarget !== model && (
                    <button
                      type="button"
                      onClick={() => void handleModelChange(autoSwitchTarget)}
                      className="rounded-full bg-amber-900 text-white px-2.5 py-0.5 text-[10px] font-medium hover:bg-amber-800 cursor-pointer shrink-0"
                    >
                      Save {autoSwitchTarget} as default
                    </button>
                  )}
                </div>
              )}

              {streamError && (
                <div className="rounded-2xl p-3 border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p className="font-semibold">Generation Notice</p>
                    <p>{streamError}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {!allowFailover && (
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof window !== "undefined") {
                              window.localStorage.setItem("buildora:auto-failover", "true");
                              window.dispatchEvent(new Event("buildora:failover-change"));
                            }
                            setStreamError(null);
                            void sendPrompt(resumePrompt, undefined, true);
                          }}
                          className="rounded-full bg-amber-900 text-white px-3 py-1 text-[10px] font-medium hover:bg-amber-800 cursor-pointer"
                        >
                          Turn Auto-Fallback On &amp; Retry
                        </button>
                      )}
                      {model !== "gemini-3.5-flash-lite" && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleModelChange("gemini-3.5-flash-lite");
                            void sendPrompt(resumePrompt, "gemini-3.5-flash-lite", true);
                          }}
                          className="rounded-full bg-[#111827] text-white px-3 py-1 text-[10px] font-medium hover:bg-[#1F2937] cursor-pointer"
                        >
                          Switch to gemini-3.5-flash-lite &amp; Retry
                        </button>
                      )}
                      {/GEMINI_API_KEY|API key|Integrations|credits|unauthorized/i.test(streamError) && (
                        <Link
                          href="/dashboard/integrations"
                          className="underline font-medium text-[11px]"
                        >
                          Configure API Key in Integrations
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Rounded Prompt Composer Bar */}
            <div className="p-3 border-t border-[#F3F4F6] bg-[#FAFAFB] space-y-2">
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {attachments.map((att, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E5E7EB] px-2.5 py-0.5 text-[10px] font-mono"
                    >
                      {att.name}
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-rose-600 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="rounded-2xl bg-white border border-[#E5E7EB] p-2.5 shadow-2xs space-y-2">
                <textarea
                  rows={2}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendPrompt(promptInput);
                    }
                  }}
                  placeholder="Describe what to build or modify..."
                  className="w-full text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none resize-none"
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <label
                      className="p-1.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#4B5563] transition-colors cursor-pointer"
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
                      className="p-1.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#4B5563] transition-colors cursor-pointer"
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
                      onChange={(e) => void handleModelChange(e.target.value)}
                      className="rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[10px] font-mono text-[#374151] focus:outline-none cursor-pointer"
                      aria-label="Select AI Model"
                    >
                      {SELECTABLE_MODEL_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={toggleAutoFailover}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-medium cursor-pointer transition-colors ${
                        allowFailover
                          ? "bg-amber-50 text-amber-800 border border-amber-200"
                          : "bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]"
                      }`}
                      title="When Off, Buildora uses only your selected model and never switches automatically"
                    >
                      Auto-Fallback {allowFailover ? "On" : "Off"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoRunLocalhost((v) => !v)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-medium cursor-pointer transition-colors ${
                        autoRunLocalhost
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-[#F3F4F6] text-[#6B7280]"
                      }`}
                      title="Automatically start localhost server after AI generation"
                    >
                      Auto-Localhost {autoRunLocalhost ? "On" : "Off"}
                    </button>
                  </div>

                  {streaming ? (
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer shrink-0"
                      title="Stop generation"
                    >
                      <Square className="w-3 h-3 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!promptInput.trim()}
                      onClick={() => void sendPrompt(promptInput)}
                      className="w-8 h-8 rounded-full bg-[#111827] hover:bg-[#1F2937] disabled:opacity-35 text-white flex items-center justify-center cursor-pointer shrink-0"
                      title="Send prompt"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* CENTER PANEL — LIVE APPLICATION PREVIEW + LOCALHOST SERVER BAR */}
        {!editorOnly && (
          <section
            className={
              fullWebsiteView
                ? "fixed inset-0 z-50 w-screen h-screen bg-white flex flex-col overflow-hidden"
                : `${previewColClass} rounded-3xl bg-white border border-[#E5E7EB] shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex flex-col ${panelHeightClass} overflow-hidden transition-all duration-200`
            }
          >
            <div className="px-3 py-2 border-b border-[#F3F4F6] flex items-center justify-between gap-2 bg-[#FAFAFB]">
              <div className="flex items-center gap-0.5 bg-[#F3F4F6] rounded-full p-0.5 shrink-0">
                <button
                  onClick={() => setViewport("desktop")}
                  className={`p-1.5 rounded-full cursor-pointer ${
                    viewport === "desktop" ? "bg-white text-[#111827] shadow-2xs" : "text-[#6B7280]"
                  }`}
                  title="Desktop viewport (1280px)"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewport("tablet")}
                  className={`p-1.5 rounded-full cursor-pointer ${
                    viewport === "tablet" ? "bg-white text-[#111827] shadow-2xs" : "text-[#6B7280]"
                  }`}
                  title="Tablet viewport (768px)"
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewport("mobile")}
                  className={`p-1.5 rounded-full cursor-pointer ${
                    viewport === "mobile" ? "bg-white text-[#111827] shadow-2xs" : "text-[#6B7280]"
                  }`}
                  title="Mobile viewport (390px)"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 mx-1 rounded-full bg-white border border-[#E5E7EB] px-3 py-1 text-[11px] font-mono truncate text-[#374151] flex items-center justify-between gap-2">
                <span className="truncate">
                  {localhostState?.running && localhostState.url
                    ? localhostState.url
                    : `/preview/${projectId}`}
                </span>
                {stageSize.width > 0 && hasPreviewEntry && (
                  <span className="text-[10px] text-[#9CA3AF] shrink-0">
                    {targetViewportPx}px · {Math.round(previewScale * 100)}%
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {!fullWebsiteView && (
                  <button
                    type="button"
                    onClick={() => setShowFilesPanel((v) => !v)}
                    className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer"
                    title={showFilesPanel ? "Hide Files panel" : "Show Files panel"}
                  >
                    {showFilesPanel ? (
                      <PanelRightClose className="w-3.5 h-3.5" />
                    ) : (
                      <PanelRightOpen className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFullWebsiteView((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-[11px] font-medium cursor-pointer ${
                    fullWebsiteView
                      ? "bg-[#111827] border-[#111827] text-white"
                      : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                  }`}
                  title={fullWebsiteView ? "Exit full website view (Esc)" : "View full developed website"}
                >
                  {fullWebsiteView ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>Exit Full View</span>
                    </>
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={() => void loadDiagnostics()}
                  className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  title="Refresh preview"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${previewLoading ? "animate-spin" : ""}`} />
                </button>
                <Link
                  href={localhostState?.running && localhostState.url ? localhostState.url : `/preview/${projectId}`}
                  target="_blank"
                  className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                  title="Open website in new tab"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Dedicated Localhost Action Strip */}
            {!fullWebsiteView && (
            <div className="px-3 py-1.5 border-b border-[#F3F4F6] bg-white flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    localhostState?.running ? "bg-emerald-500 animate-pulse" : "bg-[#D1D5DB]"
                  }`}
                />
                <span className="font-medium text-[#374151] truncate">
                  {localhostState?.supported === false
                    ? "Cloud Sandbox Preview"
                    : localhostState?.running
                    ? `Live on localhost:${localhostState.port}`
                    : "Localhost stopped"}
                </span>
              </div>
              {localhostState?.supported !== false && (
                <div className="flex items-center gap-1.5 shrink-0">
                  {localhostState?.running ? (
                    <>
                      <button
                        type="button"
                        disabled={localhostBusy}
                        onClick={() => void runLocalhostAction("restart")}
                        className="rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] px-2.5 py-1 text-[10px] font-medium text-[#111827] cursor-pointer"
                      >
                        Sync &amp; Restart
                      </button>
                      <button
                        type="button"
                        disabled={localhostBusy}
                        onClick={() => void runLocalhostAction("stop")}
                        className="rounded-full bg-rose-50 hover:bg-rose-100 px-2.5 py-1 text-[10px] font-medium text-rose-700 cursor-pointer"
                      >
                        Stop
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={localhostBusy || !hasPreviewEntry}
                      onClick={() => void runLocalhostAction("start")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white px-3 py-1 text-[10px] font-medium cursor-pointer"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      {localhostBusy ? "Starting..." : "Run on Localhost"}
                    </button>
                  )}
                </div>
              )}
            </div>
            )}

            {(visibleCompileErrors.length > 0 || runtimeError) && (
              <div className="bg-rose-600 text-white px-3 py-2 text-[11px] font-mono space-y-1 max-h-28 overflow-y-auto">
                {runtimeError && <p>Runtime Error: {runtimeError}</p>}
                {visibleCompileErrors.map((err, idx) => (
                  <p key={idx}>
                    {err.file}:{err.line} — {err.text}
                  </p>
                ))}
              </div>
            )}

            <div
              ref={previewStageRef}
              className={`flex-1 bg-[#F3F4F6] flex items-center justify-center overflow-hidden ${
                fullWebsiteView ? "p-0" : "p-2.5"
              }`}
            >
              {!hasPreviewEntry ? (
                <div className="w-full h-full bg-white rounded-2xl border border-[#E5E7EB] shadow-sm flex items-center justify-center p-6 text-center">
                  {streaming ? (
                    <div className="max-w-xs space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-100 via-rose-100 to-indigo-100 mx-auto flex items-center justify-center">
                        <FourPointStar className="w-6 h-6 animate-pulse" color="#9A3412" />
                      </div>
                      <h3 className="text-sm font-semibold text-[#111827]">
                        Building your application...
                      </h3>
                      <p className="text-xs text-[#6B7280] leading-relaxed">
                        {agentStates[agentStates.length - 1]?.summary ||
                          "Planner and Frontend agents are compiling your UI and live localhost bundle."}
                      </p>
                    </div>
                  ) : (
                    <div className="max-w-sm space-y-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#F3F4F6] mx-auto flex items-center justify-center">
                        <FourPointStar className="w-5 h-5" color="#6F0D10" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#111827]">
                          {files.length > 0
                            ? "Frontend Entry Not Generated Yet"
                            : "No Application Preview Yet"}
                        </h3>
                        <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">
                          {files.length > 0
                            ? `${files.length} supporting file(s) saved (${files.map((f) => f.path).join(", ")}), but src/App.tsx has not finished building.`
                            : "Click below to run the AI Architect and generate the runnable frontend application and localhost server."}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!conversationId || streaming}
                        onClick={() => void sendPrompt(resumePrompt)}
                        className="inline-flex items-center gap-2 rounded-full bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white px-4 py-2 text-xs font-medium cursor-pointer transition-colors"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Generate Website Now
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  style={{ width: scaledFrameWidth, height: `${availableStageH}px` }}
                  className={`bg-white overflow-hidden transition-all duration-200 ${
                    fullWebsiteView
                      ? viewport === "desktop"
                        ? "border-0 rounded-none shadow-none"
                        : "rounded-2xl border border-[#E5E7EB] shadow-md"
                      : "rounded-2xl border border-[#E5E7EB] shadow-sm"
                  }`}
                >
                  <div
                    style={{
                      width: innerViewportWidth,
                      height: innerViewportHeight,
                      transform: previewScale < 1 ? `scale(${previewScale})` : undefined,
                      transformOrigin: "top left",
                    }}
                  >
                    <iframe
                      ref={previewIframeRef}
                      key={previewNonce}
                      src={`/api/projects/${projectId}/preview?ts=${previewNonce}`}
                      title="Live Application Preview"
                      sandbox="allow-scripts allow-forms allow-modals"
                      className="w-full h-full border-0 bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* RIGHT PANEL — CODE FILES & LOCALHOST DISK FILES */}
        {(editorOnly || (!fullWebsiteView && showFilesPanel)) && (
        <section
          className={`${filesColClass} rounded-3xl bg-white border border-[#E5E7EB] shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex flex-col ${panelHeightClass} overflow-hidden transition-all duration-200`}
        >
          <div className="px-3.5 py-2.5 border-b border-[#F3F4F6] bg-[#FAFAFB] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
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
                  Files ({files.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRightTab("localhost");
                    void loadLocalhostStatus();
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

            <div className="flex items-center gap-1.5">
              {rightTab === "files" && (
                <>
                  <button
                    onClick={() => setShowNewFileInput((v) => !v)}
                    className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer"
                    title="Create new file"
                  >
                    <FilePlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void handleSaveFile()}
                    disabled={!activeFilePath || savingFile}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white text-[11px] font-medium cursor-pointer transition-colors"
                  >
                    <Save className="w-3 h-3" />
                    <span>{savingFile ? "Saving" : "Save"}</span>
                  </button>
                </>
              )}
              {!editorOnly && (
                <button
                  type="button"
                  onClick={() => setShowFilesPanel(false)}
                  className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  title="Hide Files panel"
                >
                  <PanelRightClose className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {rightTab === "localhost" ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {localhostState?.supported === false ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                  {localhostState.reason}
                </div>
              ) : (
                <>
                  <div className="rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] p-3.5 space-y-2">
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
                      {localhostState?.workspaceDir || "Not materialized yet — click Run on Localhost."}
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
                    <div className="rounded-2xl border border-[#E5E7EB] divide-y divide-[#F3F4F6] max-h-56 overflow-y-auto font-mono text-[11px]">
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
                            <span className="text-[#9CA3AF] shrink-0 ml-2">{df.sizeBytes} B</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#111827] text-[#E5E7EB] p-3 font-mono text-[10px] space-y-1 max-h-44 overflow-y-auto">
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
                  className="p-2.5 border-b border-[#F3F4F6] bg-[#FAFAFB] flex gap-1.5"
                >
                  <input
                    type="text"
                    value={newFilePath}
                    onChange={(e) => setNewFilePath(e.target.value)}
                    placeholder="src/components/Widget.tsx"
                    className="flex-1 rounded-full bg-white border border-[#E5E7EB] px-3 py-1 text-xs font-mono focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-full bg-[#111827] text-white px-3.5 py-1 text-[11px] font-medium cursor-pointer"
                  >
                    Create
                  </button>
                </form>
              )}

              <div className="grid grid-cols-12 flex-1 min-h-0">
                {/* File Tree */}
                {showFileTree && (
                <div className="col-span-5 border-r border-[#F3F4F6] flex flex-col min-h-0 bg-[#FAFAFB]">
                  <div className="p-2 border-b border-[#F3F4F6] relative">
                    <Search className="w-3 h-3 absolute left-4.5 top-4.5 text-[#9CA3AF]" />
                    <input
                      type="text"
                      value={fileSearch}
                      onChange={(e) => setFileSearch(e.target.value)}
                      placeholder="Filter files..."
                      className="w-full rounded-full bg-white border border-[#E5E7EB] pl-7 pr-2.5 py-1 text-[11px] font-mono focus:outline-none"
                    />
                  </div>

                  <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
                    {filteredFiles.length === 0 ? (
                      <p className="p-3 text-[11px] text-[#9CA3AF]">No files yet.</p>
                    ) : (
                      filteredFiles.map((file) => {
                        const isActive = file.path === activeFilePath;
                        const isDirty = dirtyPaths.has(file.path);
                        return (
                          <div
                            key={file.path}
                            className={`group flex items-center justify-between px-2.5 py-2 rounded-xl text-[11px] font-mono cursor-pointer transition-colors ${
                              isActive
                                ? "bg-[#111827] text-white"
                                : "hover:bg-white text-[#374151]"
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
                )}

                {/* Monaco Editor Pane */}
                <div className={`${showFileTree ? "col-span-7" : "col-span-12"} flex flex-col min-h-0 bg-[#1e1e1e]`}>
                  <div className="px-3 py-1.5 bg-[#111827] text-[#E5E7EB] text-[10px] font-mono flex items-center justify-between border-b border-white/10">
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
            </>
          )}
        </section>
        )}
      </div>
    </div>
  );
}
