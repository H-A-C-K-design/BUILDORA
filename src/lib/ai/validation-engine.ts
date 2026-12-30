import type { ProjectFileInput } from "@/lib/security/scanner";
import { isLikelyTruncatedSource, type BuildDiagnosticError } from "./code-repair.ts";

export interface WorkspaceValidationAudit {
  missingImports: BuildDiagnosticError[];
  truncationIssues: BuildDiagnosticError[];
  assetWarnings: BuildDiagnosticError[];
  responsiveWarnings: BuildDiagnosticError[];
  stubWarnings: BuildDiagnosticError[];
  animationWarnings: BuildDiagnosticError[];
  dependencyReport: {
    allowed: string[];
    flagged: string[];
  };
  toolsUnavailable: string[];
}

/** Allowlist of browser-safe packages permitted in generated projects without shell installs. */
export const ALLOWED_GENERATED_PACKAGES = new Set([
  "react",
  "react-dom",
  "lucide-react",
  "framer-motion",
  "motion",
  "clsx",
  "tailwind-merge",
  "class-variance-authority",
  "recharts",
  "zod",
  "date-fns",
  "canvas-confetti",
  "next",
]);

const FORBIDDEN_FILE_PATTERNS = [
  /(^|\/)\.env(\.|$)/i,
  /(^|\/)\.git(\/|$)/i,
  /\.(pem|key|pfx|p12|crt|cer|der)$/i,
  /(^|\/)id_(rsa|ed25519|ecdsa)/i,
  /(^|\/)node_modules(\/|$)/i,
  /\.(sh|bat|cmd|ps1|exe|dll|so|dylib)$/i,
];

export function validateGeneratedFilePath(rawPath: string): {
  allowed: boolean;
  reason?: string;
} {
  const clean = (rawPath || "").replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!clean) return { allowed: false, reason: "Empty file path" };
  if (clean.includes("..") || clean.includes("\0") || clean.startsWith("~")) {
    return { allowed: false, reason: "Path traversal or unsafe character rejected" };
  }
  for (const re of FORBIDDEN_FILE_PATTERNS) {
    if (re.test(clean)) {
      return { allowed: false, reason: `Disallowed sensitive or executable file path: ${clean}` };
    }
  }
  return { allowed: true };
}

export function validateDependencies(deps: string[]): {
  allowed: string[];
  flagged: string[];
} {
  const allowed: string[] = [];
  const flagged: string[] = [];
  const seen = new Set<string>();

  for (const raw of deps) {
    const clean = (raw || "").trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    const pkg = clean.startsWith("@")
      ? clean.split("/").slice(0, 2).join("/")
      : clean.split("/")[0];
    if (pkg.startsWith("next/") || ALLOWED_GENERATED_PACKAGES.has(pkg)) {
      allowed.push(pkg);
    } else {
      flagged.push(pkg);
    }
  }
  return { allowed: allowed.sort(), flagged: flagged.sort() };
}

function normalizePath(p: string): string {
  return p.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

function resolveLocalCandidates(fromFile: string, spec: string): string[] {
  const cleanSpec = spec.replace(/\\/g, "/");
  let base = "";
  if (cleanSpec.startsWith("@/")) {
    base = `src/${cleanSpec.slice(2)}`;
  } else if (cleanSpec.startsWith(".")) {
    const dir = fromFile.includes("/") ? fromFile.slice(0, fromFile.lastIndexOf("/")) : "";
    const parts = dir ? dir.split("/").filter(Boolean) : [];
    for (const seg of cleanSpec.split("/")) {
      if (!seg || seg === ".") continue;
      if (seg === "..") parts.pop();
      else parts.push(seg);
    }
    base = parts.join("/");
  } else {
    return [];
  }

  return [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    `${base}.jsx`,
    `${base}.js`,
    `${base}.css`,
    `${base}.json`,
    `${base}/index.tsx`,
    `${base}/index.ts`,
    `${base}/index.jsx`,
    `${base}/index.js`,
  ];
}

export function runWorkspaceValidationAudit(
  files: ProjectFileInput[],
  declaredDeps: string[] = []
): WorkspaceValidationAudit {
  const fileMap = new Map<string, ProjectFileInput>();
  for (const f of files) {
    fileMap.set(normalizePath(f.path), { ...f, path: normalizePath(f.path) });
  }

  const missingImports: BuildDiagnosticError[] = [];
  const truncationIssues: BuildDiagnosticError[] = [];
  const assetWarnings: BuildDiagnosticError[] = [];
  const responsiveWarnings: BuildDiagnosticError[] = [];
  const stubWarnings: BuildDiagnosticError[] = [];
  const animationWarnings: BuildDiagnosticError[] = [];
  const importedPackages: string[] = [...declaredDeps];

  let usesMotionOrKeyframes = false;
  let hasReducedMotionRule = false;

  for (const file of fileMap.values()) {
    const content = file.content || "";
    const isCode = /\.(tsx|ts|jsx|js)$/.test(file.path);
    const isUiCode = isCode && !file.path.startsWith("api/") && !file.path.startsWith("src/app/api/");

    if (file.path.endsWith(".css")) {
      if (/@keyframes\b/.test(content)) usesMotionOrKeyframes = true;
      if (/prefers-reduced-motion/i.test(content)) hasReducedMotionRule = true;
    }

    if (isUiCode && /prefers-reduced-motion/i.test(content)) {
      hasReducedMotionRule = true;
    }
    if (isUiCode && /\b(animate-|framer-motion|IntersectionObserver|transition-all)\b/.test(content)) {
      usesMotionOrKeyframes = true;
    }

    // 1. Check broken relative / @/ imports and collect bare npm imports
    if (isCode) {
      const importRe = /(?:from|import)\s+["']([^"']+)["']/g;
      let m: RegExpExecArray | null;
      while ((m = importRe.exec(content)) !== null) {
        const spec = (m[1] ?? "").trim();
        if (!spec || spec.startsWith("node:") || spec.startsWith("https://") || spec.startsWith("http://")) {
          continue;
        }
        const line = content.slice(0, m.index).split(/\r?\n/).length;
        if (spec.startsWith(".") || spec.startsWith("@/")) {
          const candidates = resolveLocalCandidates(file.path, spec);
          const resolved = candidates.some((c) => fileMap.has(c) || fileMap.has(`src/${c}`));
          if (!resolved && !spec.endsWith(".css")) {
            missingImports.push({
              file: file.path,
              line,
              text: `Missing local module import "${spec}". Create the file or fix the import path.`,
            });
          }
        } else {
          importedPackages.push(spec);
        }
      }

      // 2. Check truncation heuristically on frontend code (including unclosed blocks ending in JSX tags)
      if (isUiCode) {
        const stripped = content
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[\s\S])*\1/g, '""');
        const openBraces = (stripped.match(/\{/g) ?? []).length;
        const closeBraces = (stripped.match(/\}/g) ?? []).length;
        if (isLikelyTruncatedSource(content, []) || openBraces > closeBraces) {
          truncationIssues.push({
            file: file.path,
            line: content.split(/\r?\n/).length,
            text: `Source file "${file.path}" looks truncated or incomplete near EOF (${openBraces > closeBraces ? `${openBraces - closeBraces} unclosed brace(s)` : "unexpected ending"}). Complete the unfinished block cleanly.`,
          });
        }
      }

      // 3. Check incomplete placeholders / stubs
      if (isUiCode) {
        const stubRe = /\b(TODO|FIXME)\b|lorem ipsum|onClick=\{\(\)\s*=>\s*\{\s*\}\}/gi;
        let sm: RegExpExecArray | null;
        while ((sm = stubRe.exec(content)) !== null) {
          const line = content.slice(0, sm.index).split(/\r?\n/).length;
          stubWarnings.push({
            file: file.path,
            line,
            text: `Placeholder or empty handler detected ("${sm[0]}"). Replace with real domain content or working state logic.`,
          });
          if (stubWarnings.length >= 12) break;
        }
      }
    }

    // 4. Check missing local image / asset references (/images/..., /assets/...)
    if (isUiCode || file.path.endsWith(".html") || file.path.endsWith(".css")) {
      const localAssetRe = /(?:src|href)=["'](\/(?:images|assets|media)\/[^"'?#]+)["']|url\(["']?(\/(?:images|assets|media)\/[^"')?#]+)["']?\)/gi;
      let am: RegExpExecArray | null;
      while ((am = localAssetRe.exec(content)) !== null) {
        const assetPath = (am[1] || am[2] || "").replace(/^\/+/, "");
        if (!assetPath) continue;
        if (!fileMap.has(assetPath) && !fileMap.has(`public/${assetPath}`)) {
          const line = content.slice(0, am.index).split(/\r?\n/).length;
          assetWarnings.push({
            file: file.path,
            line,
            text: `Missing local asset "/${assetPath}". Replace with a layered inline SVG, CSS gradient visual, or valid external asset.`,
          });
        }
      }
    }

    // 5. Check responsive risks (hardcoded huge desktop-only widths & missing viewport meta)
    if (file.path.endsWith(".html") && !/name=["']viewport["']/i.test(content)) {
      responsiveWarnings.push({
        file: file.path,
        line: 1,
        text: 'Missing <meta name="viewport" content="width=device-width, initial-scale=1.0" /> for mobile responsiveness.',
      });
    }
    if (isUiCode) {
      const fixedWidthRe = /\b(?:min-)?w-\[(9\d\d|1\d\d\d)px\]/g;
      let fm: RegExpExecArray | null;
      while ((fm = fixedWidthRe.exec(content)) !== null) {
        const line = content.slice(0, fm.index).split(/\r?\n/).length;
        responsiveWarnings.push({
          file: file.path,
          line,
          text: `Hardcoded desktop width "${fm[0]}" may cause horizontal overflow on mobile. Use max-w-* with w-full instead.`,
        });
      }
    }
  }

  if (usesMotionOrKeyframes && !hasReducedMotionRule) {
    animationWarnings.push({
      file: "src/index.css",
      line: 1,
      text: "Custom animations detected without an explicit @media (prefers-reduced-motion: reduce) rule in workspace CSS (preview bundler applies a safety fallback).",
    });
  }

  const dependencyReport = validateDependencies(importedPackages);

  return {
    missingImports,
    truncationIssues,
    assetWarnings,
    responsiveWarnings,
    stubWarnings,
    animationWarnings,
    dependencyReport,
    toolsUnavailable: [
      "Headless browser visual screenshot rendering & automated runtime click tests are not executed in the server runtime.",
      "Arbitrary AI-generated shell commands (npm install / custom scripts) are disabled for production security; packages are resolved from the allowlist via esm.sh in preview.",
    ],
  };
}
