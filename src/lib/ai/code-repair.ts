import type { ProjectFileInput } from "@/lib/security/scanner";

export interface BuildDiagnosticError {
  file: string;
  line: number;
  text: string;
}

function normalizePath(p: string): string {
  return p.replace(/^virtual:/, "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

function resolveCandidatePaths(fromFile: string, spec: string): string[] {
  const cleanSpec = spec.replace(/\\/g, "/");
  let rawBase = "";
  if (cleanSpec.startsWith("@/")) {
    rawBase = `src/${cleanSpec.slice(2)}`;
  } else if (cleanSpec.startsWith("./") || cleanSpec.startsWith("../")) {
    const dir = fromFile.includes("/") ? fromFile.slice(0, fromFile.lastIndexOf("/")) : "";
    const parts = dir ? dir.split("/").filter(Boolean) : [];
    for (const seg of cleanSpec.split("/")) {
      if (!seg || seg === ".") continue;
      if (seg === "..") parts.pop();
      else parts.push(seg);
    }
    rawBase = parts.join("/");
  } else {
    return [];
  }

  return [
    rawBase,
    `${rawBase}.tsx`,
    `${rawBase}.ts`,
    `${rawBase}.jsx`,
    `${rawBase}.js`,
    `${rawBase}.css`,
    `${rawBase}/index.tsx`,
    `${rawBase}/index.ts`,
    `${rawBase}/index.jsx`,
    `${rawBase}/index.js`,
  ];
}

export function groupErrorsByFile(
  errors: BuildDiagnosticError[],
  files: ProjectFileInput[]
): Array<{ file: ProjectFileInput; errors: BuildDiagnosticError[] }> {
  const fallback =
    files.find((f) => normalizePath(f.path) === "src/App.tsx") ||
    files.find((f) => normalizePath(f.path) === "index.html") ||
    files[0];
  if (!fallback || errors.length === 0) return [];

  const fileMap = new Map<string, ProjectFileInput>();
  for (const f of files) {
    fileMap.set(normalizePath(f.path), f);
  }

  const grouped = new Map<string, { file: ProjectFileInput; errors: BuildDiagnosticError[]; seen: Set<string> }>();
  for (const err of errors) {
    const normErrFile = normalizePath(err.file);
    const target = fileMap.get(normErrFile) || fallback;
    const key = normalizePath(target.path);
    let bucket = grouped.get(key);
    if (!bucket) {
      bucket = { file: target, errors: [], seen: new Set<string>() };
      grouped.set(key, bucket);
    }
    const sig = `${err.line}:${err.text}`;
    if (!bucket.seen.has(sig)) {
      bucket.seen.add(sig);
      bucket.errors.push(err);
    }
  }

  return Array.from(grouped.values()).map(({ file, errors: list }) => ({ file, errors: list }));
}

export function extractImportedSiblingPaths(
  targetFile: ProjectFileInput,
  allFiles: ProjectFileInput[],
  maxSiblings = 4
): ProjectFileInput[] {
  const byPath = new Map<string, ProjectFileInput>();
  for (const f of allFiles) {
    byPath.set(normalizePath(f.path), f);
  }
  const targetNorm = normalizePath(targetFile.path);
  const found: ProjectFileInput[] = [];
  const seen = new Set<string>([targetNorm]);
  const importRe = /(?:from|import)\s+["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(targetFile.content)) !== null) {
    const spec = m[1];
    for (const candidate of resolveCandidatePaths(targetNorm, spec)) {
      if (seen.has(candidate)) continue;
      const hit = byPath.get(candidate);
      if (hit) {
        seen.add(candidate);
        found.push(hit);
        if (found.length >= maxSiblings) return found;
        break;
      }
    }
  }
  return found;
}

export function isLikelyTruncatedSource(
  code: string,
  errors: BuildDiagnosticError[]
): boolean {
  const errText = errors.map((e) => e.text).join(" ");
  if (/unexpected end of file|unterminated|expected "\.\.\."|expected "}"|expected "\)"/i.test(errText)) {
    return true;
  }
  const trimmed = code.trimEnd();
  if (!trimmed) return false;
  if (/<[A-Za-z][A-Za-z0-9._-]*[^>]*$/.test(trimmed)) return true;
  const lastChar = trimmed[trimmed.length - 1];
  return ![";", "}", ">", ")", "`"].includes(lastChar);
}

export function buildRepairPrompt(opts: {
  projectName: string;
  targetFile: ProjectFileInput;
  errors: BuildDiagnosticError[];
  relatedFiles: ProjectFileInput[];
  conversationHistoryContext: string;
}): string {
  const errLines = opts.errors
    .map((e) => `- ${opts.targetFile.path}:${e.line} — ${e.text}`)
    .join("\n");
  const siblingBlock =
    opts.relatedFiles.length > 0
      ? opts.relatedFiles
          .map((f) => `--- ${f.path} (${f.language}) ---\n${f.content.slice(0, 12_000)}`)
          .join("\n\n")
      : "(None)";
  const truncationNote = isLikelyTruncatedSource(opts.targetFile.content, opts.errors)
    ? `\nTRUNCATION RECOVERY NOTE:\nThis file appears cut off before completion. Preserve ALL existing lines, views, data, and styling above the cutoff. Complete the unfinished section near the end cleanly, close every open JSX tag/brace/parenthesis, and ensure the default component export is intact. Do NOT delete or stub out existing sections.\n`
    : "";

  return `Project: ${opts.projectName}

Errors to Fix in ${opts.targetFile.path}:
${errLines}
${truncationNote}
Conversation Context (preserve user requirements & design choices):
${opts.conversationHistoryContext}

Related Sibling Files (check exact named/default exports and prop types):
${siblingBlock}

Broken Source File (${opts.targetFile.path}):
${opts.targetFile.content.slice(0, 180_000)}`;
}

export function extractRepairedFileCode(rawOutput: string): string {
  const repairMatch = rawOutput.match(
    /<buildora_file\b[^>]*>([\s\S]*?)(?:<\/buildora_file>|$)/i
  );
  let code = (repairMatch ? repairMatch[1] : rawOutput)
    .replace(/^\r?\n/, "")
    .replace(/\r?\n$/, "");
  const fenceMatch = code.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (fenceMatch) code = fenceMatch[1];
  return code;
}

export function buildAutoFixUserPrompt(
  runtimeError: string | null,
  compileErrors: BuildDiagnosticError[]
): string {
  const parts: string[] = [
    "Auto-fix the following error(s) accurately while preserving all existing UI, features, and prior requirements:",
  ];
  if (runtimeError) {
    parts.push(`- Runtime Error: ${runtimeError}`);
  }
  for (const err of compileErrors.slice(0, 8)) {
    parts.push(`- ${err.file}:${err.line} — ${err.text}`);
  }
  parts.push(
    "Inspect imports/exports (named vs default), React hook rules, valid lucide-react icon names, and JSX/TSX syntax carefully."
  );
  return parts.join("\n");
}
