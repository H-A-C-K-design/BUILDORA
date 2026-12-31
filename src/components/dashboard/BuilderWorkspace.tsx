"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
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
  Loader2,
  FolderOpen,
  FileCode2,
  Play,
  Terminal,
  PanelLeftClose,
  PanelLeftOpen,
  Library,
  Maximize2,
  Minimize2,
  Blocks,
  Sparkles,
  Crosshair,
  GitCompareArrows,
  Lock,
  Unlock,
  X,
} from "lucide-react";
import { GEMINI_DEFAULT_MODEL } from "@/lib/ai/models";
import { buildAutoFixUserPrompt } from "@/lib/ai/code-repair";
import {
  BOLT_PROMPT_PROFILES,
  formatInspectedElementPrompt,
  isFileLocked,
  type PromptProfileId,
  type StarterStackInfo,
} from "@/lib/workbench/bolt-features";
import WorkbenchDiffView from "@/components/dashboard/WorkbenchDiffView";
import WorkbenchSearchPanel from "@/components/dashboard/WorkbenchSearchPanel";
import type {
  ArchitectState,
  CatalogAssetRef,
  ClarificationQuestion,
  CompletenessStatus,
  ProjectSpecificationPlan,
} from "@/lib/architect/types";
import ClarificationQuestionCard from "@/components/dashboard/ClarificationQuestionCard";
import ProjectPlanCard from "@/components/dashboard/ProjectPlanCard";
import ChatComponentPicker from "@/components/dashboard/ChatComponentPicker";
import {
  DEFAULT_IMAGE_PROMPT,
  extractImagesFromClipboard,
  isImageAttachment,
  MAX_IMAGES_PER_PROMPT,
  processImageFileForPrompt,
  type AttachmentPayload,
} from "@/lib/image-attachments";
import { detectWebDesignMode } from "@/lib/ai/web-design-skills";
import {
  formatImageQuotaExhaustedMessage,
  MAX_WINDOW_IMAGES,
} from "@/lib/image-quota";
import ImageAttachmentTray from "@/components/dashboard/ImageAttachmentTray";
import {
  configureMonacoDefaults,
  getMonacoLanguage,
  syncMonacoWorkspaceLibs,
  toMonacoModelPath,
} from "@/lib/editor/monaco-libs";
import type { Monaco } from "@monaco-editor/react";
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
  agent_steps?: {
    messageType?: string;
    questions?: ClarificationQuestion[];
    plan?: ProjectSpecificationPlan;
    importedComponents?: Array<{ name: string; path: string; kind: string }>;
  } | null;
  created_at?: string;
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

interface BuilderWorkspaceProps {
  projectId: string;
  projectName: string;
  preferredModel?: string;
  initialPrompt?: string;
  editorOnly?: boolean;
}

export default function BuilderWorkspace({
  projectId,
  projectName,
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
  const [rightTab, setRightTab] = useState<"files" | "diff" | "search" | "localhost">("files");
  const [studioDrawerTab, setStudioDrawerTab] = useState<"diff" | "search" | null>(null);
  const [lockedPaths, setLockedPaths] = useState<string[]>([]);
  const [starterStack, setStarterStack] = useState<StarterStackInfo | null>(null);
  const [promptProfile, setPromptProfile] = useState<PromptProfileId>("standard");
  const [inspectMode, setInspectMode] = useState(false);

  const [conversationId, setConversationId] = useState<string>("");
  const [conversations, setConversations] = useState<Array<{ id: string; title: string }>>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = useState(initialPrompt ?? "");
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [imageQuota, setImageQuota] = useState<{
    imagesRemaining: number;
    maxImages: number;
    nextImageResetAt: string | null;
  }>({
    imagesRemaining: MAX_WINDOW_IMAGES,
    maxImages: MAX_WINDOW_IMAGES,
    nextImageResetAt: null,
  });

  const [streaming, setStreaming] = useState(false);
  const [architectBusy, setArchitectBusy] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [architectState, setArchitectState] = useState<ArchitectState>("DISCOVERY");
  const [completenessStatus, setCompletenessStatus] =
    useState<CompletenessStatus>("Needs clarification");
  const [activeQuestions, setActiveQuestions] = useState<ClarificationQuestion[]>([]);
  const [activePlan, setActivePlan] = useState<ProjectSpecificationPlan | null>(null);
  const [selectedCatalog, setSelectedCatalog] = useState<CatalogAssetRef[]>([]);
  const [showComponentPicker, setShowComponentPicker] = useState(false);
  const [autoBuildMode, setAutoBuildMode] = useState(false);

  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewNonce, setPreviewNonce] = useState<number>(1);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [compileErrors, setCompileErrors] = useState<
    Array<{ file: string; line: number; text: string }>
  >([]);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [savingFile, setSavingFile] = useState(false);

  const [localhostState, setLocalhostState] = useState<LocalhostState | null>(null);
  const [localhostBusy, setLocalhostBusy] = useState(false);

  const [showChatPanel] = useState(true);
  const [mobilePane, setMobilePane] = useState<"chat" | "preview">("chat");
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
  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const monacoEditorRef = useRef<{
    revealLineInCenter: (line: number) => void;
    setPosition: (pos: { lineNumber: number; column: number }) => void;
    focus: () => void;
  } | null>(null);
  const autostartConsumedRef = useRef(false);

  const loadLocks = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/locks`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        lockedPaths?: string[];
        starter?: StarterStackInfo;
      };
      setLockedPaths(Array.isArray(data.lockedPaths) ? data.lockedPaths : []);
      if (data.starter) setStarterStack(data.starter);
    } catch {
      // ignore transient error
    }
  }, [projectId]);

  const toggleFileLock = useCallback(
    async (filePath: string) => {
      const currentlyLocked = isFileLocked(filePath, lockedPaths);
      try {
        const res = await fetch(`/api/projects/${projectId}/locks`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: filePath, locked: !currentlyLocked }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { lockedPaths?: string[] };
        setLockedPaths(Array.isArray(data.lockedPaths) ? data.lockedPaths : []);
      } catch {
        // ignore transient error
      }
    },
    [lockedPaths, projectId]
  );

  const toggleInspectMode = useCallback(() => {
    setInspectMode((prev) => {
      const next = !prev;
      previewIframeRef.current?.contentWindow?.postMessage(
        { type: "buildora:inspector-toggle", active: next },
        "*"
      );
      return next;
    });
  }, []);

  const handleJumpToMatch = useCallback(
    (filePath: string, line: number) => {
      const target = files.find((f) => f.path === filePath);
      if (target) {
        setActiveFilePath(target.path);
        setEditorContent(target.content);
        if (editorOnly) {
          setRightTab("files");
          setTimeout(() => {
            monacoEditorRef.current?.setPosition({ lineNumber: line, column: 1 });
            monacoEditorRef.current?.revealLineInCenter(line);
            monacoEditorRef.current?.focus();
          }, 80);
        } else {
          setStudioDrawerTab(null);
          setPromptInput((prev) =>
            prev.trim()
              ? `${prev} @${filePath}:${line} `
              : `In \`${filePath}\` line ${line}, `
          );
          setTimeout(() => promptTextareaRef.current?.focus(), 60);
        }
      }
    },
    [files, editorOnly]
  );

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
    setInspectMode(false);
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
      if (data.architectState) setArchitectState(data.architectState);
      if (data.completenessStatus) setCompletenessStatus(data.completenessStatus);
      const loadedQuestions = Array.isArray(data.questions)
        ? (data.questions as ClarificationQuestion[])
        : [];
      setActiveQuestions(loadedQuestions.filter((q) => q.status === "pending"));
      if (data.plan) {
        setActivePlan(data.plan as ProjectSpecificationPlan);
      }
      const reqCatalog = [
        ...((data.requirements?.selectedComponents as CatalogAssetRef[] | undefined) ?? []),
        ...((data.requirements?.selectedMotionTemplates as CatalogAssetRef[] | undefined) ?? []),
        ...((data.requirements?.selectedAnimations as CatalogAssetRef[] | undefined) ?? []),
      ];
      if (reqCatalog.length > 0) {
        setSelectedCatalog(reqCatalog);
      }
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
      void loadLocks();
    });
    return () => {
      active = false;
    };
  }, [loadFiles, loadConversation, loadDiagnostics, loadLocalhostStatus, loadLocks]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== previewIframeRef.current?.contentWindow) return;
      if (event.data?.type === "buildora:preview-error") {
        const msg = String(event.data.message || "Preview runtime error");
        if (/MetaMask|chrome-extension|moz-extension|safari-extension|ResizeObserver loop/i.test(msg)) {
          return;
        }
        setRuntimeError(msg);
      } else if (event.data?.type === "buildora:element-selected") {
        const refText = formatInspectedElementPrompt({
          tag: String(event.data.tag || "div"),
          id: String(event.data.id || ""),
          classes: String(event.data.classes || ""),
          text: String(event.data.text || ""),
          selector: String(event.data.selector || ""),
        });
        setInspectMode(false);
        setMobilePane("chat");
        setPromptInput((prev) => (prev.trim() ? `${prev.trim()} ${refText}` : refText));
        setTimeout(() => promptTextareaRef.current?.focus(), 60);
      } else if (event.data?.type === "buildora:inspector-cancelled") {
        setInspectMode(false);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  useEffect(() => {
    if (!monacoRef.current) return;
    syncMonacoWorkspaceLibs(monacoRef.current, files, activeFilePath);
  }, [files, activeFilePath]);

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

  const refreshImageQuota = useCallback(() => {
    fetch("/api/account", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user && typeof d.user.imagesRemaining === "number") {
          setImageQuota({
            imagesRemaining: d.user.imagesRemaining,
            maxImages: d.user.maxImages ?? MAX_WINDOW_IMAGES,
            nextImageResetAt: d.user.nextImageResetAt ?? null,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshImageQuota();
    window.addEventListener("buildora:credits-updated", refreshImageQuota);
    return () => window.removeEventListener("buildora:credits-updated", refreshImageQuota);
  }, [refreshImageQuota]);

  const stageImageFiles = useCallback(
    async (imageFiles: File[]) => {
      if (imageFiles.length === 0) return;
      setStreamError(null);
      const currentImgCount = attachments.filter(isImageAttachment).length;
      const allowedSlots =
        Math.min(imageQuota.imagesRemaining, MAX_IMAGES_PER_PROMPT) - currentImgCount;
      if (allowedSlots <= 0) {
        setStreamError(
          formatImageQuotaExhaustedMessage({
            imagesRemaining: imageQuota.imagesRemaining,
            requestedCount: currentImgCount + imageFiles.length,
            nextResetAt: imageQuota.nextImageResetAt,
          })
        );
        return;
      }

      const toAdd = imageFiles.slice(0, allowedSlots);
      const next: AttachmentPayload[] = [];
      for (let i = 0; i < toAdd.length; i += 1) {
        try {
          next.push(await processImageFileForPrompt(toAdd[i], currentImgCount + i + 1));
        } catch (err) {
          setStreamError(err instanceof Error ? err.message : "Failed to read pasted image.");
        }
      }
      if (next.length > 0) {
        setAttachments((prev) => [...prev, ...next]);
      }
      if (imageFiles.length > toAdd.length) {
        setStreamError(
          formatImageQuotaExhaustedMessage({
            imagesRemaining: imageQuota.imagesRemaining,
            requestedCount: currentImgCount + imageFiles.length,
            nextResetAt: imageQuota.nextImageResetAt,
          })
        );
      }
    },
    [attachments, imageQuota.imagesRemaining, imageQuota.nextImageResetAt]
  );

  const handleAttachmentPick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "file" | "image"
  ) => {
    const list = Array.from(e.target.files ?? []);
    const imgFiles: File[] = [];
    const textFiles: File[] = [];

    for (const file of list) {
      if (kind === "image" || file.type.startsWith("image/")) {
        imgFiles.push(file);
      } else {
        textFiles.push(file);
      }
    }

    if (imgFiles.length > 0) {
      await stageImageFiles(imgFiles);
    }

    if (textFiles.length > 0) {
      const next: AttachmentPayload[] = [];
      for (const file of textFiles) {
        const text = await file.text();
        next.push({
          name: file.name,
          mimeType: file.type || "text/plain",
          textContent: text.slice(0, 60_000),
        });
      }
      setAttachments((prev) => [...prev, ...next]);
    }

    e.target.value = "";
  };

  const sendPrompt = useCallback(
    async (promptText: string, overrideAttachments?: AttachmentPayload[]) => {
      const activeAttachments = overrideAttachments ?? attachments;
      const hasImages = activeAttachments.some(isImageAttachment);
      const effectivePrompt = promptText.trim() || (hasImages ? DEFAULT_IMAGE_PROMPT : "");
      if (!effectivePrompt || !conversationId || streaming) return;

      setStreamError(null);
      setStreaming(true);

      const userMsg: ChatMessage = {
        id: `local-${Date.now()}`,
        role: "user",
        content: effectivePrompt,
        attachments: activeAttachments.map((a) => ({ name: a.name, mimeType: a.mimeType })),
      };
      setMessages((prev) => [...prev, userMsg]);
      const sentAttachments = [...activeAttachments];
      if (!overrideAttachments) {
        setAttachments([]);
      }
      setPromptInput("");
      if (promptTextareaRef.current) {
        promptTextareaRef.current.style.height = "";
      }

      const controller = new AbortController();
      abortRef.current = controller;
      let receivedTerminalEvent = false;

      const processFrame = async (frame: string) => {
        const eventMatch = frame.match(/^event:\s*(.+)$/m);
        const dataMatch = frame.match(/^data:\s*(.+)$/m);
        if (!eventMatch || !dataMatch) return;

        const eventName = eventMatch[1].trim();
        const payload = JSON.parse(dataMatch[1]) as Record<string, unknown>;

        if (eventName === "state.changed") {
          if (payload.state) setArchitectState(String(payload.state) as ArchitectState);
          if (payload.completenessStatus) {
            setCompletenessStatus(String(payload.completenessStatus) as CompletenessStatus);
          }
        } else if (eventName === "agent.status" || eventName === "token" || eventName === "model.switched") {
          // Keep chat telemetry minimal — show only "thinking ..." while streaming.
        } else if (eventName === "file.updated") {
          // Defer full workspace file + diagnostics reload until stream completion to avoid
          // re-reading every project_files document on each emitted file.
        } else if (eventName === "error") {
          receivedTerminalEvent = true;
          setStreamError(String(payload.message ?? "AI streaming error"));
        } else if (eventName === "done") {
          receivedTerminalEvent = true;
          const text = String(payload.assistantText ?? "");
          const importedList = Array.isArray(payload.importedComponents)
            ? (payload.importedComponents as Array<{ name: string; path: string; kind: string }>)
            : undefined;
          if (payload.state) setArchitectState(String(payload.state) as ArchitectState);
          setCompletenessStatus(
            String(payload.state) === "FAILED" ? "Validation required" : "Preview available"
          );
          setMessages((prev) => [
            ...prev,
            {
              id: `ast-${Date.now()}`,
              role: "assistant",
              content: text,
              model_used: String(payload.modelUsed ?? GEMINI_DEFAULT_MODEL),
              agent_steps: importedList?.length
                ? { messageType: "completion_summary", importedComponents: importedList }
                : undefined,
            },
          ]);
          await loadFiles();
          await loadDiagnostics();
          window.dispatchEvent(new Event("buildora:credits-updated"));
          if (localhostState?.supported) {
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
            prompt: effectivePrompt,
            model: GEMINI_DEFAULT_MODEL,
            allowFailover: true,
            promptProfile,
            selectedCatalogIds: selectedCatalog.map((c) => c.id),
            attachments: sentAttachments,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const errJson = await res.json().catch(() => ({}));
          if (hasImages) {
            refreshImageQuota();
          }
          if (res.status === 402) {
            window.dispatchEvent(new Event("buildora:credits-updated"));
          }
          throw new Error(errJson.error || `Request failed (${res.status})`);
        }
        if (hasImages) {
          window.dispatchEvent(new Event("buildora:credits-updated"));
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
      loadFiles,
      loadDiagnostics,
      localhostState?.supported,
      runLocalhostAction,
      refreshImageQuota,
      selectedCatalog,
      promptProfile,
    ]
  );

  const handleChatSubmit = useCallback(
    async (rawPrompt: string) => {
      const hasImages = attachments.some(isImageAttachment);
      const effectivePrompt = rawPrompt.trim() || (hasImages ? DEFAULT_IMAGE_PROMPT : "");
      if (!effectivePrompt || !conversationId || streaming || architectBusy) return;

      // Discuss mode, screenshots, Auto-Fix, or explicit Auto-Build go straight to streaming endpoint.
      if (
        promptProfile === "discuss" ||
        autoBuildMode ||
        hasImages ||
        /^Auto-fix the following error/i.test(effectivePrompt)
      ) {
        await sendPrompt(effectivePrompt);
        return;
      }

      setStreamError(null);
      setArchitectBusy(true);
      setArchitectState("ANALYZING_PROMPT");
      try {
        const res = await fetch(`/api/projects/${projectId}/architect`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "analyze",
            conversationId,
            prompt: effectivePrompt,
            selectedCatalogIds: selectedCatalog.map((c) => c.id),
            autoMode: autoBuildMode,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Architect request failed (${res.status})`);
        }
        setPromptInput("");
        if (promptTextareaRef.current) {
          promptTextareaRef.current.style.height = "";
        }
        if (data.state) setArchitectState(data.state);
        if (data.completenessStatus) setCompletenessStatus(data.completenessStatus);
        if (Array.isArray(data.questions)) setActiveQuestions(data.questions);
        if (data.plan) setActivePlan(data.plan);

        if (data.state === "GENERATING_FILES") {
          await sendPrompt(effectivePrompt);
        } else {
          await loadConversation(conversationId);
        }
      } catch (err) {
        setStreamError(err instanceof Error ? err.message : "Failed to analyze prompt.");
      } finally {
        setArchitectBusy(false);
      }
    },
    [
      attachments,
      autoBuildMode,
      conversationId,
      streaming,
      architectBusy,
      projectId,
      selectedCatalog,
      sendPrompt,
      loadConversation,
      promptProfile,
    ]
  );

  const handleSubmitAnswers = useCallback(
    async (
      answers: Array<{
        questionId: string;
        skipped?: boolean;
        value?: string | string[] | number | boolean | null;
      }>
    ) => {
      if (!conversationId || architectBusy || streaming) return;
      setStreamError(null);
      setArchitectBusy(true);
      setArchitectState("CREATING_PROJECT_PLAN");
      try {
        const res = await fetch(`/api/projects/${projectId}/architect`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "answer",
            conversationId,
            answers,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Failed to save answers.");
        }
        setActiveQuestions([]);
        if (data.state) setArchitectState(data.state);
        if (data.completenessStatus) setCompletenessStatus(data.completenessStatus);
        if (data.plan) setActivePlan(data.plan);
        await loadConversation(conversationId);
      } catch (err) {
        setStreamError(err instanceof Error ? err.message : "Failed to process answers.");
      } finally {
        setArchitectBusy(false);
      }
    },
    [conversationId, architectBusy, streaming, projectId, loadConversation]
  );

  const handlePlanAction = useCallback(
    async (planAction: "approve" | "improve" | "modify") => {
      if (!conversationId || architectBusy || streaming) return;
      setStreamError(null);
      setArchitectBusy(true);
      try {
        const res = await fetch(`/api/projects/${projectId}/architect`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "plan_action",
            conversationId,
            planAction,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Failed to update project plan.");
        }
        if (data.state) setArchitectState(data.state);
        if (data.completenessStatus) setCompletenessStatus(data.completenessStatus);
        if (data.plan) setActivePlan(data.plan);
        await loadConversation(conversationId);

        if (planAction === "approve") {
          const buildPrompt =
            [...messages].reverse().find((m) => m.role === "user")?.content?.trim() ||
            `Build the approved "${projectName}" application using the approved specification and imported Buildora components.`;
          setArchitectBusy(false);
          await sendPrompt(buildPrompt);
          return;
        }
      } catch (err) {
        setStreamError(err instanceof Error ? err.message : "Plan action failed.");
      } finally {
        setArchitectBusy(false);
      }
    },
    [conversationId, architectBusy, streaming, projectId, loadConversation, messages, projectName, sendPrompt]
  );

  const toggleCatalogItem = useCallback(
    (item: CatalogAssetRef) => {
      setSelectedCatalog((prev) => {
        const exists = prev.some((p) => p.id === item.id);
        const next = exists ? prev.filter((p) => p.id !== item.id) : [...prev, item];
        if (conversationId) {
          void fetch(`/api/projects/${projectId}/architect`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "plan_action",
              conversationId,
              planAction: "attach_components",
              selectedCatalogIds: next.map((x) => x.id),
            }),
          }).catch(() => {});
        }
        return next;
      });
    },
    [conversationId, projectId]
  );

  // Safely consume one-time sessionStorage autostart set right before redirect from Create Project
  useEffect(() => {
    if (!conversationId || autostartConsumedRef.current || messages.length > 0 || streaming) {
      return;
    }
    if (typeof window === "undefined") return;
    const key = `buildora:autostart:${projectId}`;
    const attKey = `buildora:autostart-attachments:${projectId}`;
    const queued = sessionStorage.getItem(key);
    const queuedAttRaw = sessionStorage.getItem(attKey);
    if (queued) {
      autostartConsumedRef.current = true;
      sessionStorage.removeItem(key);
      sessionStorage.removeItem(attKey);
      let queuedAttachments: AttachmentPayload[] | undefined;
      if (queuedAttRaw) {
        try {
          const parsed = JSON.parse(queuedAttRaw) as AttachmentPayload[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            queuedAttachments = parsed;
          }
        } catch {
          queuedAttachments = undefined;
        }
      }
      void Promise.resolve().then(() => sendPrompt(queued, queuedAttachments));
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
  }, [showChatPanel, fullWebsiteView, editorOnly, hasPreviewEntry]);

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

  const previewColClass = !showChatPanel ? "xl:col-span-12" : "xl:col-span-9";
  const filesColClass = "xl:col-span-12";
  const panelHeightClass = "h-[calc(100dvh-10rem)] min-h-[420px] xl:h-[calc(100dvh-5.75rem)]";

  const visibleCompileErrors = hasPreviewEntry
    ? compileErrors
    : compileErrors.filter((err) => err.file !== "workspace");

  const resumePrompt =
    promptInput.trim() ||
    [...messages].reverse().find((m) => m.role === "user")?.content?.trim() ||
    `Generate a complete, responsive interactive frontend application for "${projectName}" with entry file src/App.tsx.`;

  const isCreditExhaustedError = Boolean(
    streamError &&
      /credits completed|credits used|Upgrade to Pro|Upgrade to Studio|12-hour cycle/i.test(
        streamError
      )
  );
  const isApiKeyError = Boolean(
    streamError && /GEMINI_API_KEY|API key|Integrations|unauthorized/i.test(streamError)
  );

  return (
    <div className={fullWebsiteView ? "" : "space-y-2.5"}>
      {/* Mobile Chat / Preview Switcher (< xl) */}
      {!editorOnly && !fullWebsiteView && (
        <div className="xl:hidden flex items-center gap-1 bg-white border border-[#E5E7EB] rounded-full p-1">
          <button
            type="button"
            onClick={() => setMobilePane("chat")}
            className={`flex-1 py-1.5 px-3 rounded-full text-xs font-medium cursor-pointer transition-colors ${
              mobilePane === "chat"
                ? "bg-[#111827] text-white"
                : "text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            AI Chat
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("preview")}
            className={`flex-1 py-1.5 px-3 rounded-full text-xs font-medium cursor-pointer transition-colors ${
              mobilePane === "preview"
                ? "bg-[#111827] text-white"
                : "text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            Live Preview
          </button>
        </div>
      )}

      {/* 2-PANEL LUMINOUS STUDIO WORKSPACE (FILES LIVE IN LIBRARY) */}
      <div className={fullWebsiteView ? "" : "grid grid-cols-1 xl:grid-cols-12 gap-3"}>
        {/* LEFT PANEL — AI ARCHITECT CHAT */}
        {!editorOnly && !fullWebsiteView && showChatPanel && (
          <section
            className={`${
              mobilePane === "chat" ? "flex" : "hidden xl:flex"
            } xl:col-span-3 rounded-3xl bg-white border border-[#E5E7EB] shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex-col ${panelHeightClass} overflow-hidden`}
          >
            <div className="px-4 py-3 border-b border-[#F3F4F6] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Bot className="w-4 h-4 text-[#111827] shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[#111827] block truncate">
                    AI Architect
                  </span>
                  <span className="text-[9px] font-medium text-[#0D343E] block truncate">
                    {completenessStatus}
                  </span>
                </div>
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
                <div key={m.id} className="space-y-2">
                  <div
                    className={`p-3.5 rounded-2xl ${
                      m.role === "user"
                        ? "bg-[#111827] text-white ml-6"
                        : "bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] mr-3"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1 text-[10px] font-medium opacity-70">
                      <span>{m.role === "user" ? "You" : "Buildora AI"}</span>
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
                    {Array.isArray(m.agent_steps?.importedComponents) &&
                      m.agent_steps.importedComponents.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-[#E5E7EB] flex flex-wrap gap-1">
                          {m.agent_steps.importedComponents.map((comp) => (
                            <span
                              key={comp.path}
                              className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#0D343E]/10 text-[#0D343E]"
                            >
                              <Blocks className="w-2.5 h-2.5" />
                              {comp.name}
                            </span>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              ))}

              {/* Active Interactive Clarification Questions */}
              {activeQuestions.length > 0 && !streaming && (
                <div className="mr-1">
                  <ClarificationQuestionCard
                    questions={activeQuestions}
                    disabled={architectBusy || streaming}
                    onSubmit={(answers) => void handleSubmitAnswers(answers)}
                  />
                </div>
              )}

              {/* Active Project Specification Plan */}
              {activePlan &&
                architectState === "AWAITING_APPROVAL" &&
                activeQuestions.length === 0 &&
                !streaming && (
                  <div className="mr-1">
                    <ProjectPlanCard
                      plan={activePlan}
                      disabled={architectBusy || streaming}
                      onApproveAndGenerate={() => void handlePlanAction("approve")}
                      onModify={() => void handlePlanAction("modify")}
                      onImprove={() => void handlePlanAction("improve")}
                    />
                  </div>
                )}

              {/* Minimal thinking indicator while analyzing or streaming */}
              {(streaming || architectBusy) && (
                <div className="inline-flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-xs text-[#6B7280] mr-3">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4B5563] shrink-0" />
                  <span className="animate-pulse">thinking ...</span>
                </div>
              )}

              {streamError && (
                <div
                  role="alert"
                  className={`rounded-2xl p-3 border text-xs flex items-start gap-2 ${
                    isCreditExhaustedError
                      ? "border-amber-300 bg-amber-50 text-amber-950"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p className="font-semibold">
                      {isCreditExhaustedError ? "Credits Completed · Upgrade Plan" : "Generation Notice"}
                    </p>
                    <p>{streamError}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {isCreditExhaustedError ? (
                        <Link
                          href="/dashboard/plans"
                          className="rounded-full bg-[#111827] text-white px-3.5 py-1 text-[10px] font-semibold hover:bg-[#1F2937]"
                        >
                          View Plans &amp; Upgrade
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setStreamError(null);
                            void sendPrompt(resumePrompt);
                          }}
                          className="rounded-full bg-[#111827] text-white px-3 py-1 text-[10px] font-medium hover:bg-[#1F2937] cursor-pointer"
                        >
                          Retry Generation
                        </button>
                      )}
                      {isApiKeyError && (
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
              {showComponentPicker && (
                <ChatComponentPicker
                  projectId={projectId}
                  selected={selectedCatalog}
                  onToggle={toggleCatalogItem}
                  onClose={() => setShowComponentPicker(false)}
                />
              )}

              {selectedCatalog.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selectedCatalog.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0D343E]/10 text-[#0D343E] px-2 py-0.5 text-[10px] font-medium"
                    >
                      <Blocks className="w-2.5 h-2.5" />
                      <span className="truncate max-w-[120px]">{item.name}</span>
                      <button
                        type="button"
                        onClick={() => toggleCatalogItem(item)}
                        aria-label={`Remove ${item.name}`}
                        className="hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div
                className="rounded-2xl bg-white border border-[#E5E7EB] p-3 shadow-2xs space-y-2.5"
                onDragOver={(e) => {
                  if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
                }}
                onDrop={(e) => {
                  const droppedImages = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
                    f.type.startsWith("image/")
                  );
                  if (droppedImages.length > 0) {
                    e.preventDefault();
                    void stageImageFiles(droppedImages);
                  }
                }}
              >
                <textarea
                  ref={promptTextareaRef}
                  rows={2}
                  value={promptInput}
                  onChange={(e) => {
                    setPromptInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                  }}
                  onPaste={(e) => {
                    const pastedImages = extractImagesFromClipboard(e.clipboardData);
                    if (pastedImages.length > 0) {
                      e.preventDefault();
                      void stageImageFiles(pastedImages);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleChatSubmit(promptInput);
                    }
                  }}
                  placeholder="Describe what to build or modify..."
                  className="w-full min-h-[52px] max-h-[160px] text-xs leading-relaxed text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none resize-y overflow-y-auto py-0.5"
                />

                <div className="pt-1.5 border-t border-[#F3F4F6] space-y-1.5">
                  <ImageAttachmentTray
                    attachments={attachments}
                    onRemove={(idx) =>
                      setAttachments((prev) => prev.filter((_, i) => i !== idx))
                    }
                    imagesRemaining={imageQuota.imagesRemaining}
                    maxImages={imageQuota.maxImages}
                    nextImageResetAt={imageQuota.nextImageResetAt}
                    compact
                  />
                  {attachments.some(isImageAttachment) && (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0D343E]/10 text-[#0D343E] px-2.5 py-0.5 text-[10px] font-medium">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>
                        {
                          detectWebDesignMode({
                            prompt: promptInput,
                            hasImages: true,
                            isFollowUp: files.length > 0,
                            existingFileCount: files.length,
                          }).badgeLabel
                        }
                      </span>
                    </div>
                  )}
                </div>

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
                      className={`p-1.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#4B5563] transition-colors ${
                        imageQuota.imagesRemaining <= 0
                          ? "opacity-45 cursor-not-allowed"
                          : "cursor-pointer"
                      }`}
                      title="Attach UI or error screenshot (max 10 images; resets 16h after reaching 0)"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        multiple
                        disabled={imageQuota.imagesRemaining <= 0}
                        className="hidden"
                        onChange={(e) => void handleAttachmentPick(e, "image")}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowComponentPicker((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer ${
                        showComponentPicker || selectedCatalog.length > 0
                          ? "bg-[#0D343E] text-white border-[#0D343E]"
                          : "bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#4B5563] border-transparent"
                      }`}
                      title="Import Buildora Motion Templates (500)"
                    >
                      <Blocks className="w-3 h-3" />
                      <span>Templates{selectedCatalog.length > 0 ? ` (${selectedCatalog.length})` : ""}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoBuildMode((v) => !v)}
                      className={`rounded-full px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer ${
                        autoBuildMode
                          ? "bg-[#111827] text-white border-[#111827]"
                          : "bg-[#F3F4F6] text-[#4B5563] border-transparent hover:bg-[#E5E7EB]"
                      }`}
                      title="Toggle between Plan First (asks clarifying questions) and Auto-Build"
                    >
                      {autoBuildMode ? "Auto-Build" : "Plan First"}
                    </button>
                    <select
                      value={promptProfile}
                      onChange={(e) => setPromptProfile(e.target.value as PromptProfileId)}
                      aria-label="Prompt profile"
                      title="Select AI Prompt Profile (Standard, Concise, Diligent, or read-only Discuss)"
                      className={`rounded-full px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer focus:outline-none ${
                        promptProfile === "discuss"
                          ? "bg-amber-50 text-amber-900 border-amber-200"
                          : "bg-[#F3F4F6] text-[#374151] border-transparent hover:bg-[#E5E7EB]"
                      }`}
                    >
                      {BOLT_PROMPT_PROFILES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.shortLabel}
                        </option>
                      ))}
                    </select>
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
                      disabled={architectBusy || (!promptInput.trim() && attachments.length === 0)}
                      onClick={() => void handleChatSubmit(promptInput)}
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
                ? "fixed inset-0 z-50 w-screen h-[100dvh] bg-white flex flex-col overflow-hidden"
                : `${
                    mobilePane === "preview" ? "flex" : "hidden xl:flex"
                  } ${previewColClass} rounded-3xl bg-white border border-[#E5E7EB] shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex-col ${panelHeightClass} overflow-hidden transition-all duration-200`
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
                  <>
                    <button
                      type="button"
                      disabled={!hasPreviewEntry}
                      onClick={toggleInspectMode}
                      className={`p-1.5 rounded-full border cursor-pointer disabled:opacity-40 transition-colors ${
                        inspectMode
                          ? "bg-[#0D343E] border-[#0D343E] text-white"
                          : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                      }`}
                      title={
                        inspectMode
                          ? "Inspect mode active — click an element in preview (Esc to cancel)"
                          : "Inspect element in preview to target edits in chat"
                      }
                      aria-label="Inspect preview element"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudioDrawerTab((t) => (t === "diff" ? null : "diff"))}
                      className={`p-1.5 rounded-full border cursor-pointer transition-colors ${
                        studioDrawerTab === "diff"
                          ? "bg-[#111827] border-[#111827] text-white"
                          : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                      }`}
                      title="Inspect line-by-line diff against snapshots"
                      aria-label="Open diff viewer"
                    >
                      <GitCompareArrows className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudioDrawerTab((t) => (t === "search" ? null : "search"))}
                      className={`relative p-1.5 rounded-full border cursor-pointer transition-colors ${
                        studioDrawerTab === "search"
                          ? "bg-[#111827] border-[#111827] text-white"
                          : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                      }`}
                      title="Search project files & manage file locks"
                      aria-label="Open project search and file locks"
                    >
                      <Search className="w-3.5 h-3.5" />
                      {lockedPaths.length > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-amber-500 text-white text-[8px] font-bold flex items-center justify-center">
                          {lockedPaths.length}
                        </span>
                      )}
                    </button>
                    <Link
                      href={`/dashboard/library?project=${projectId}`}
                      className="p-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                      title="Open project files in Library"
                    >
                      <Library className="w-3.5 h-3.5" />
                    </Link>
                  </>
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
              <div className="bg-rose-600 text-white px-3 py-2 text-[11px] font-mono flex items-start justify-between gap-2 max-h-32 overflow-y-auto">
                <div className="space-y-1 min-w-0">
                  {runtimeError && <p>Runtime Error: {runtimeError}</p>}
                  {visibleCompileErrors.map((err, idx) => (
                    <p key={idx}>
                      {err.file}:{err.line} — {err.text}
                    </p>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!conversationId || streaming}
                  onClick={() => {
                    const fixPrompt = buildAutoFixUserPrompt(runtimeError, visibleCompileErrors);
                    setRuntimeError(null);
                    setMobilePane("chat");
                    void sendPrompt(fixPrompt);
                  }}
                  className="shrink-0 rounded-full bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-50 px-3 py-1 font-sans text-[10px] font-semibold cursor-pointer"
                >
                  {streaming ? "Fixing..." : "Auto-Fix with AI"}
                </button>
              </div>
            )}

            <div
              ref={previewStageRef}
              className={`relative flex-1 bg-[#F3F4F6] flex items-center justify-center overflow-hidden ${
                fullWebsiteView ? "p-0" : "p-2.5"
              }`}
            >
              {inspectMode && !fullWebsiteView && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 rounded-full bg-[#0D343E] text-white px-3.5 py-1 text-[11px] font-medium shadow-md flex items-center gap-2">
                  <Crosshair className="w-3 h-3" />
                  <span>Click any element in preview to target it in chat</span>
                  <button
                    type="button"
                    onClick={toggleInspectMode}
                    className="text-white/75 hover:text-white cursor-pointer"
                    aria-label="Exit inspect mode"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {studioDrawerTab && !fullWebsiteView && (
                <div className="absolute inset-2 z-30 rounded-2xl border border-[#E5E7EB] bg-white shadow-xl flex flex-col overflow-hidden">
                  <div className="px-3 py-2 border-b border-[#E5E7EB] bg-[#FAFAFB] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 bg-[#F3F4F6] rounded-full p-0.5 text-[11px] font-medium">
                      <button
                        type="button"
                        onClick={() => setStudioDrawerTab("diff")}
                        className={`px-3 py-1 rounded-full cursor-pointer ${
                          studioDrawerTab === "diff"
                            ? "bg-white text-[#111827] shadow-2xs"
                            : "text-[#6B7280]"
                        }`}
                      >
                        Diff Viewer
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudioDrawerTab("search")}
                        className={`px-3 py-1 rounded-full cursor-pointer ${
                          studioDrawerTab === "search"
                            ? "bg-white text-[#111827] shadow-2xs"
                            : "text-[#6B7280]"
                        }`}
                      >
                        Search &amp; Locks ({lockedPaths.length})
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {starterStack && (
                        <span className="hidden sm:inline-flex items-center rounded-full bg-[#0D343E]/10 text-[#0D343E] px-2.5 py-0.5 text-[10px] font-medium">
                          {starterStack.label}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setStudioDrawerTab(null)}
                        className="p-1.5 rounded-full hover:bg-[#E5E7EB] text-[#4B5563] cursor-pointer"
                        aria-label="Close workbench drawer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0">
                    {studioDrawerTab === "diff" ? (
                      <WorkbenchDiffView
                        projectId={projectId}
                        files={files}
                        activeFilePath={activeFilePath}
                        lockedPaths={lockedPaths}
                        onToggleLock={(p) => void toggleFileLock(p)}
                        onSelectFile={(p) => handleJumpToMatch(p, 1)}
                      />
                    ) : (
                      <WorkbenchSearchPanel
                        files={files}
                        lockedPaths={lockedPaths}
                        onToggleLock={(p) => void toggleFileLock(p)}
                        onJumpToMatch={handleJumpToMatch}
                      />
                    )}
                  </div>
                </div>
              )}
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
                      <p className="text-xs text-[#6B7280] leading-relaxed animate-pulse">
                        thinking ...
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

        {/* RIGHT PANEL — CODE FILES & LOCALHOST DISK FILES (EDITOR-ONLY ROUTE) */}
        {editorOnly && (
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
                  onClick={() => setRightTab("diff")}
                  className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                    rightTab === "diff"
                      ? "bg-white text-[#111827] shadow-2xs"
                      : "text-[#6B7280]"
                  }`}
                >
                  Diff
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab("search")}
                  className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                    rightTab === "search"
                      ? "bg-white text-[#111827] shadow-2xs"
                      : "text-[#6B7280]"
                  }`}
                >
                  Search{lockedPaths.length > 0 ? ` (${lockedPaths.length}🔒)` : ""}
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
            </div>
          </div>

          {rightTab === "diff" ? (
            <div className="flex-1 min-h-0">
              <WorkbenchDiffView
                projectId={projectId}
                files={files}
                activeFilePath={activeFilePath}
                lockedPaths={lockedPaths}
                onToggleLock={(p) => void toggleFileLock(p)}
                onSelectFile={(p) => handleJumpToMatch(p, 1)}
              />
            </div>
          ) : rightTab === "search" ? (
            <div className="flex-1 min-h-0">
              <WorkbenchSearchPanel
                files={files}
                lockedPaths={lockedPaths}
                onToggleLock={(p) => void toggleFileLock(p)}
                onJumpToMatch={handleJumpToMatch}
              />
            </div>
          ) : rightTab === "localhost" ? (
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
                              {isFileLocked(file.path, lockedPaths) && (
                                <Lock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                              )}
                              {isDirty && <span className="text-amber-400">●</span>}
                            </div>
                            <div className="hidden group-hover:flex items-center gap-1 shrink-0 ml-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void toggleFileLock(file.path);
                                }}
                                title={
                                  isFileLocked(file.path, lockedPaths)
                                    ? "Unlock file"
                                    : "Lock file against AI edits"
                                }
                                className="hover:text-amber-300 cursor-pointer"
                              >
                                {isFileLocked(file.path, lockedPaths) ? (
                                  <Lock className="w-3 h-3 text-amber-400" />
                                ) : (
                                  <Unlock className="w-3 h-3" />
                                )}
                              </button>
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
                    <div className="flex items-center gap-2 shrink-0">
                      {activeFilePath && (
                        <button
                          type="button"
                          onClick={() => void toggleFileLock(activeFilePath)}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-sans cursor-pointer ${
                            isFileLocked(activeFilePath, lockedPaths)
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-white/10 hover:bg-white/20 text-white"
                          }`}
                        >
                          {isFileLocked(activeFilePath, lockedPaths) ? (
                            <>
                              <Lock className="w-2.5 h-2.5" /> Locked
                            </>
                          ) : (
                            <>
                              <Unlock className="w-2.5 h-2.5" /> Lock
                            </>
                          )}
                        </button>
                      )}
                      <span className="uppercase">{currentFile?.language ?? "plaintext"}</span>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0">
                    <MonacoEditor
                      height="100%"
                      path={toMonacoModelPath(activeFilePath)}
                      language={getMonacoLanguage(activeFilePath, currentFile?.language)}
                      value={editorContent}
                      theme="vs-dark"
                      beforeMount={(monaco) => {
                        monacoRef.current = monaco;
                        configureMonacoDefaults(monaco);
                        syncMonacoWorkspaceLibs(monaco, files, activeFilePath);
                      }}
                      onMount={(editor, monaco) => {
                        monacoRef.current = monaco;
                        monacoEditorRef.current = editor;
                        configureMonacoDefaults(monaco);
                        syncMonacoWorkspaceLibs(monaco, files, activeFilePath);
                      }}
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
