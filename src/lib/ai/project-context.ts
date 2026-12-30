import type { ProjectFileInput } from "@/lib/security/scanner";

export interface ProjectMemoryDigest {
  projectName: string;
  framework: string;
  applicationType: string;
  fileCount: number;
  fileTree: string[];
  designTokens: Array<{ name: string; value: string }>;
  componentsAndExports: Array<{ path: string; exports: string[] }>;
  detectedDependencies: string[];
  recentModifications: string[];
  knownIssues: string[];
  formatted: string;
}

function classifyFileRole(filePath: string): string {
  const p = filePath.toLowerCase();
  if (p.includes("/api/") || p.startsWith("api/")) return "api";
  if (p.endsWith(".css")) return "styles";
  if (p.endsWith(".sql") || p.startsWith("db/")) return "database";
  if (p.includes("/data/") || p.includes("mockdata")) return "data";
  if (p.includes("/components/")) return "component";
  if (p.endsWith("app.tsx") || p.endsWith("page.tsx") || p.endsWith("index.html")) return "page";
  if (p.endsWith(".json")) return "config";
  return "module";
}

function extractCssDesignTokens(files: ProjectFileInput[], maxTokens = 24): Array<{ name: string; value: string }> {
  const tokens: Array<{ name: string; value: string }> = [];
  const seen = new Set<string>();
  const varRe = /(--[a-zA-Z0-9-]+)\s*:\s*([^;}\r\n]+);/g;

  for (const file of files) {
    if (!file.path.endsWith(".css")) continue;
    varRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = varRe.exec(file.content)) !== null) {
      const name = m[1].trim();
      const value = m[2].trim();
      if (seen.has(name) || !value || value.length > 80) continue;
      seen.add(name);
      tokens.push({ name, value });
      if (tokens.length >= maxTokens) return tokens;
    }
  }
  return tokens;
}

function extractFileExports(files: ProjectFileInput[]): Array<{ path: string; exports: string[] }> {
  const result: Array<{ path: string; exports: string[] }> = [];
  for (const file of files) {
    if (!/\.(tsx|ts|jsx|js)$/.test(file.path)) continue;
    const found = new Set<string>();

    const defaultFn = file.content.match(/\bexport\s+default\s+(?:async\s+)?(?:function|class)\s+([A-Za-z0-9_$]+)/);
    if (defaultFn) found.add(`default:${defaultFn[1]}`);
    else if (/\bexport\s+default\b/.test(file.content)) found.add("default");

    const namedRe = /\bexport\s+(?:async\s+)?(?:function|const|let|class|interface|type)\s+([A-Za-z0-9_$]+)/g;
    let nm: RegExpExecArray | null;
    while ((nm = namedRe.exec(file.content)) !== null) {
      found.add(nm[1]);
    }

    if (found.size > 0) {
      result.push({ path: file.path, exports: Array.from(found).slice(0, 12) });
    }
  }
  return result.slice(0, 20);
}

function extractImportedPackages(files: ProjectFileInput[]): string[] {
  const pkgs = new Set<string>();
  const importRe = /(?:from|import)\s+["']([^"']+)["']/g;
  for (const file of files) {
    if (!/\.(tsx|ts|jsx|js)$/.test(file.path)) continue;
    importRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(file.content)) !== null) {
      const spec = (m[1] ?? "").trim();
      if (
        !spec ||
        spec.startsWith(".") ||
        spec.startsWith("@/") ||
        spec.startsWith("node:") ||
        spec.startsWith("https://") ||
        spec.startsWith("http://")
      ) {
        continue;
      }
      const pkg = spec.startsWith("@")
        ? spec.split("/").slice(0, 2).join("/")
        : spec.split("/")[0];
      if (pkg) pkgs.add(pkg);
    }
  }
  return Array.from(pkgs).sort();
}

export function buildProjectMemoryDigest(opts: {
  projectName: string;
  framework: string;
  applicationType: string;
  files: ProjectFileInput[];
  recentModifications?: string[];
  knownIssues?: string[];
  statusLabel?: string;
}): ProjectMemoryDigest {
  const sortedFiles = [...opts.files].sort((a, b) => a.path.localeCompare(b.path));
  const fileTree = sortedFiles.map((f) => {
    const lines = f.content.split(/\r?\n/).length;
    return `${f.path} [${classifyFileRole(f.path)}, ${lines} lines]`;
  });
  const designTokens = extractCssDesignTokens(sortedFiles);
  const componentsAndExports = extractFileExports(sortedFiles);
  const detectedDependencies = extractImportedPackages(sortedFiles);
  const recentModifications = (opts.recentModifications ?? []).filter(Boolean).slice(-6);
  const knownIssues = (opts.knownIssues ?? []).filter(Boolean).slice(0, 8);

  const lines: string[] = [
    `Project Memory Digest — ${opts.projectName} (${opts.applicationType} · ${opts.framework})`,
    `Status: ${opts.statusLabel || (opts.files.length > 0 ? "existing_project" : "greenfield")} · Files: ${opts.files.length}`,
  ];

  if (fileTree.length > 0) {
    lines.push(`File Tree:\n${fileTree.slice(0, 32).map((l) => `  - ${l}`).join("\n")}`);
  }
  if (designTokens.length > 0) {
    lines.push(
      `Extracted CSS Design Tokens:\n${designTokens.map((t) => `  ${t.name}: ${t.value}`).join("\n")}`
    );
  }
  if (componentsAndExports.length > 0) {
    lines.push(
      `Existing Components & Exports (reuse/match exact names):\n${componentsAndExports
        .map((c) => `  - ${c.path}: ${c.exports.join(", ")}`)
        .join("\n")}`
    );
  }
  if (detectedDependencies.length > 0) {
    lines.push(`Imported Packages: ${detectedDependencies.join(", ")}`);
  }
  if (recentModifications.length > 0) {
    lines.push(`Recent Modifications:\n${recentModifications.map((r) => `  - ${r}`).join("\n")}`);
  }
  if (knownIssues.length > 0) {
    lines.push(`Known Open Issues:\n${knownIssues.map((i) => `  - ${i}`).join("\n")}`);
  }

  return {
    projectName: opts.projectName,
    framework: opts.framework,
    applicationType: opts.applicationType,
    fileCount: opts.files.length,
    fileTree,
    designTokens,
    componentsAndExports,
    detectedDependencies,
    recentModifications,
    knownIssues,
    formatted: lines.join("\n"),
  };
}
