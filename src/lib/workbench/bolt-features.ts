/**
 * Buildora Workbench Features inspired by MIT-licensed stackblitz-labs/bolt.diy:
 * - Prompt Library profiles (standard, concise, diligent, discuss)
 * - Line-by-line unified diff engine
 * - Fast workspace full-text / regex search
 * - File conflict locking helpers (prevents AI from overwriting locked files)
 * - Starter template / stack auto-detection
 * - Preview element inspector prompt formatter
 */

export type PromptProfileId = "standard" | "concise" | "diligent" | "discuss";

export interface BoltPromptProfile {
  id: PromptProfileId;
  label: string;
  shortLabel: string;
  description: string;
  editsFiles: boolean;
  systemInstruction: string;
}

export const BOLT_PROMPT_PROFILES: readonly BoltPromptProfile[] = [
  {
    id: "standard",
    label: "Standard",
    shortLabel: "Standard",
    description: "Balanced Buildora full-stack architecture, polish, and targeted edits.",
    editsFiles: true,
    systemInstruction:
      "PROMPT PROFILE (STANDARD): Deliver clean, complete, production-ready code with balanced visual polish, clear structure, and concise explanations.",
  },
  {
    id: "concise",
    label: "Concise",
    shortLabel: "Concise",
    description: "Fast, minimal diffs with tight code and brief summaries (no bloat).",
    editsFiles: true,
    systemInstruction:
      "PROMPT PROFILE (CONCISE): Keep output ultra-focused and direct. Write the smallest clean code change needed to solve the user's request. Avoid decorative bloat, unnecessary abstractions, extra unrequested sections, or long prose. Summarize changes in 2-4 crisp bullet points.",
  },
  {
    id: "diligent",
    label: "Diligent",
    shortLabel: "Diligent",
    description: "Deep architectural rigor, edge cases, accessibility, and strict validation.",
    editsFiles: true,
    systemInstruction:
      "PROMPT PROFILE (DILIGENT): Apply extra engineering thoroughness. Explicitly handle loading/empty/error states, keyboard accessibility (ARIA labels, focus states, Esc handling), responsive breakpoints (390px/768px/1280px), clean TypeScript types, input validation, and edge cases. Explain key architectural choices clearly.",
  },
  {
    id: "discuss",
    label: "Discuss Only",
    shortLabel: "Discuss",
    description: "Plan, debug, and explain in chat without modifying any project files.",
    editsFiles: false,
    systemInstruction:
      "PROMPT PROFILE (DISCUSS MODE — READ ONLY): You are strictly in advisory/discussion mode. Do NOT output <buildora_file> blocks and do NOT claim any files were created, edited, or deleted. Inspect the provided workspace context, answer the user's question accurately, explain root causes or trade-offs, and propose concrete next steps they can approve when ready to switch back to a build profile.",
  },
] as const;

export function getBoltPromptProfile(id?: string | null): BoltPromptProfile {
  const match = BOLT_PROMPT_PROFILES.find((p) => p.id === id);
  return match ?? BOLT_PROMPT_PROFILES[0];
}

export function normalizeLockedPath(rawPath: string): string | null {
  if (typeof rawPath !== "string") return null;
  const cleaned = rawPath
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/");
  if (!cleaned || cleaned.length > 260) return null;
  const segments = cleaned.split("/");
  if (segments.some((s) => !s || s === "." || s === "..")) return null;
  if (cleaned.includes("\0")) return null;
  return cleaned;
}

export function normalizeLockedPaths(paths?: ReadonlyArray<string> | null): string[] {
  if (!Array.isArray(paths)) return [];
  const seen = new Set<string>();
  for (const raw of paths) {
    const norm = normalizeLockedPath(raw);
    if (norm) seen.add(norm);
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

export function isFileLocked(
  filePath: string,
  lockedPaths?: ReadonlyArray<string> | null
): boolean {
  if (!Array.isArray(lockedPaths) || lockedPaths.length === 0) return false;
  const target = normalizeLockedPath(filePath);
  if (!target) return false;
  return lockedPaths.some((p) => normalizeLockedPath(p) === target);
}

export interface DiffLine {
  type: "equal" | "added" | "removed";
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

export interface FileDiffResult {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
  hasChanges: boolean;
  truncated: boolean;
}

/**
 * Computes a clean line-by-line unified diff between oldText and newText.
 * Uses bounded prefix/suffix trimming + LCS DP, falling back gracefully on huge files.
 */
export function computeLineDiff(
  oldText: string,
  newText: string,
  maxMatrixCells = 250_000
): FileDiffResult {
  if (oldText === newText) {
    const rawLines = oldText === "" ? [] : oldText.split(/\r?\n/);
    return {
      lines: rawLines.map((text, idx) => ({
        type: "equal",
        oldLine: idx + 1,
        newLine: idx + 1,
        text,
      })),
      addedCount: 0,
      removedCount: 0,
      unchangedCount: rawLines.length,
      hasChanges: false,
      truncated: false,
    };
  }

  const oldLines = oldText === "" ? [] : oldText.split(/\r?\n/);
  const newLines = newText === "" ? [] : newText.split(/\r?\n/);

  let start = 0;
  while (
    start < oldLines.length &&
    start < newLines.length &&
    oldLines[start] === newLines[start]
  ) {
    start += 1;
  }

  let oldEnd = oldLines.length;
  let newEnd = newLines.length;
  while (
    oldEnd > start &&
    newEnd > start &&
    oldLines[oldEnd - 1] === newLines[newEnd - 1]
  ) {
    oldEnd -= 1;
    newEnd -= 1;
  }

  const prefix: DiffLine[] = [];
  for (let i = 0; i < start; i += 1) {
    prefix.push({ type: "equal", oldLine: i + 1, newLine: i + 1, text: oldLines[i] });
  }

  const oldMid = oldLines.slice(start, oldEnd);
  const newMid = newLines.slice(start, newEnd);
  const middle: DiffLine[] = [];
  let truncated = false;

  if (oldMid.length * newMid.length > maxMatrixCells) {
    truncated = true;
    for (let i = 0; i < oldMid.length; i += 1) {
      middle.push({
        type: "removed",
        oldLine: start + i + 1,
        newLine: null,
        text: oldMid[i],
      });
    }
    for (let j = 0; j < newMid.length; j += 1) {
      middle.push({
        type: "added",
        oldLine: null,
        newLine: start + j + 1,
        text: newMid[j],
      });
    }
  } else {
    const m = oldMid.length;
    const n = newMid.length;
    const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        if (oldMid[i] === newMid[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (oldMid[i] === newMid[j]) {
        middle.push({
          type: "equal",
          oldLine: start + i + 1,
          newLine: start + j + 1,
          text: oldMid[i],
        });
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        middle.push({
          type: "removed",
          oldLine: start + i + 1,
          newLine: null,
          text: oldMid[i],
        });
        i += 1;
      } else {
        middle.push({
          type: "added",
          oldLine: null,
          newLine: start + j + 1,
          text: newMid[j],
        });
        j += 1;
      }
    }
    while (i < m) {
      middle.push({
        type: "removed",
        oldLine: start + i + 1,
        newLine: null,
        text: oldMid[i],
      });
      i += 1;
    }
    while (j < n) {
      middle.push({
        type: "added",
        oldLine: null,
        newLine: start + j + 1,
        text: newMid[j],
      });
      j += 1;
    }
  }

  const suffix: DiffLine[] = [];
  for (let i = 0; i < oldLines.length - oldEnd; i += 1) {
    suffix.push({
      type: "equal",
      oldLine: oldEnd + i + 1,
      newLine: newEnd + i + 1,
      text: oldLines[oldEnd + i],
    });
  }

  const lines = [...prefix, ...middle, ...suffix];
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;
  for (const line of lines) {
    if (line.type === "added") addedCount += 1;
    else if (line.type === "removed") removedCount += 1;
    else unchangedCount += 1;
  }

  return {
    lines,
    addedCount,
    removedCount,
    unchangedCount,
    hasChanges: addedCount > 0 || removedCount > 0,
    truncated,
  };
}

export interface WorkspaceSearchMatch {
  path: string;
  line: number;
  column: number;
  matchText: string;
  preview: string;
}

export interface WorkspaceSearchResult {
  matches: WorkspaceSearchMatch[];
  filesMatched: number;
  truncated: boolean;
  error: string | null;
}

export function searchWorkspaceFiles(
  files: ReadonlyArray<{ path: string; content: string }>,
  query: string,
  opts?: {
    caseSensitive?: boolean;
    useRegex?: boolean;
    maxResults?: number;
  }
): WorkspaceSearchResult {
  const trimmed = query ?? "";
  if (!trimmed.trim()) {
    return { matches: [], filesMatched: 0, truncated: false, error: null };
  }

  const caseSensitive = Boolean(opts?.caseSensitive);
  const useRegex = Boolean(opts?.useRegex);
  const maxResults = Math.min(Math.max(opts?.maxResults ?? 120, 1), 500);

  let regex: RegExp | null = null;
  if (useRegex) {
    if (trimmed.length > 160) {
      return {
        matches: [],
        filesMatched: 0,
        truncated: false,
        error: "Regex query is too long (max 160 characters).",
      };
    }
    try {
      regex = new RegExp(trimmed, caseSensitive ? "g" : "gi");
    } catch (err) {
      return {
        matches: [],
        filesMatched: 0,
        truncated: false,
        error: err instanceof Error ? err.message : "Invalid regular expression.",
      };
    }
  }

  const needle = caseSensitive ? trimmed : trimmed.toLowerCase();
  const matches: WorkspaceSearchMatch[] = [];
  const matchedFiles = new Set<string>();
  let truncated = false;

  outer: for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      const lineText = lines[idx];
      if (useRegex && regex) {
        regex.lastIndex = 0;
        const m = regex.exec(lineText);
        if (!m || m[0].length === 0) continue;
        matches.push({
          path: file.path,
          line: idx + 1,
          column: m.index + 1,
          matchText: m[0],
          preview: lineText.trim().slice(0, 180),
        });
      } else {
        const hay = caseSensitive ? lineText : lineText.toLowerCase();
        const colIdx = hay.indexOf(needle);
        if (colIdx === -1) continue;
        matches.push({
          path: file.path,
          line: idx + 1,
          column: colIdx + 1,
          matchText: lineText.slice(colIdx, colIdx + trimmed.length),
          preview: lineText.trim().slice(0, 180),
        });
      }
      matchedFiles.add(file.path);
      if (matches.length >= maxResults) {
        truncated = true;
        break outer;
      }
    }
  }

  return {
    matches,
    filesMatched: matchedFiles.size,
    truncated,
    error: null,
  };
}

export interface StarterStackInfo {
  id: "empty" | "nextjs" | "react-tsx" | "static-html" | "backend-only";
  label: string;
  entryPath: string | null;
  hasBackendApi: boolean;
  hasDatabaseSchema: boolean;
  hasTypeScript: boolean;
  hasTailwind: boolean;
}

export function detectStarterStack(
  files: ReadonlyArray<{ path: string; content?: string }>
): StarterStackInfo {
  if (!files || files.length === 0) {
    return {
      id: "empty",
      label: "Empty Workspace",
      entryPath: null,
      hasBackendApi: false,
      hasDatabaseSchema: false,
      hasTypeScript: false,
      hasTailwind: false,
    };
  }

  const paths = files.map((f) => f.path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, ""));
  const hasBackendApi = paths.some(
    (p) => p.startsWith("src/app/api/") || p.startsWith("api/") || p.endsWith("/route.ts")
  );
  const hasDatabaseSchema = paths.some(
    (p) => p.endsWith(".sql") || p.endsWith(".prisma") || p.endsWith("firestore.rules")
  );
  const hasTypeScript = paths.some((p) => /\.(ts|tsx)$/.test(p));
  const hasTailwind = files.some(
    (f) =>
      f.path.includes("tailwind") ||
      (typeof f.content === "string" &&
        /@import\s+["']tailwindcss["']|@tailwind\s+base|className=/.test(f.content))
  );

  const nextEntry = paths.find(
    (p) => p === "src/app/page.tsx" || p === "app/page.tsx" || p === "src/pages/index.tsx"
  );
  if (nextEntry && paths.some((p) => p === "src/app/layout.tsx" || p === "app/layout.tsx" || p === "next.config.ts" || p === "next.config.mjs")) {
    return {
      id: "nextjs",
      label: hasBackendApi ? "Next.js Full-Stack" : "Next.js App Router",
      entryPath: nextEntry,
      hasBackendApi,
      hasDatabaseSchema,
      hasTypeScript,
      hasTailwind,
    };
  }

  const reactEntry = [
    "src/App.tsx",
    "src/main.tsx",
    "src/index.tsx",
    "App.tsx",
    "src/App.jsx",
    "index.tsx",
  ].find((candidate) => paths.includes(candidate));
  if (reactEntry || paths.some((p) => /\.(tsx|jsx)$/.test(p) && !p.includes("/api/"))) {
    return {
      id: "react-tsx",
      label: hasBackendApi ? "React + API Stack" : hasTypeScript ? "React + TypeScript" : "React + JSX",
      entryPath: reactEntry ?? paths.find((p) => /\.(tsx|jsx)$/.test(p) && !p.includes("/api/")) ?? null,
      hasBackendApi,
      hasDatabaseSchema,
      hasTypeScript,
      hasTailwind,
    };
  }

  const htmlEntry = paths.find((p) => p === "index.html" || p === "public/index.html");
  if (htmlEntry) {
    return {
      id: "static-html",
      label: "Static HTML/CSS/JS",
      entryPath: htmlEntry,
      hasBackendApi,
      hasDatabaseSchema,
      hasTypeScript,
      hasTailwind,
    };
  }

  return {
    id: "backend-only",
    label: hasBackendApi ? "API / Backend Only" : "Workspace Files",
    entryPath: null,
    hasBackendApi,
    hasDatabaseSchema,
    hasTypeScript,
    hasTailwind,
  };
}

export interface InspectedElementInfo {
  tag: string;
  id?: string;
  classes?: string;
  text?: string;
  selector: string;
}

export function formatInspectedElementPrompt(el: InspectedElementInfo): string {
  const parts = [`Target element: <${el.tag.toLowerCase()}>`];
  if (el.id) parts.push(`#${el.id}`);
  if (el.selector) parts.push(`(selector: \`${el.selector.slice(0, 120)}\`)`);
  const snippet = (el.text ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (snippet) parts.push(`containing "${snippet}"`);
  return `${parts.join(" ")} — `;
}
