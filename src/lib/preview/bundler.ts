import { createRequire } from "node:module";
import * as esbuild from "esbuild";
import * as LucideIcons from "lucide-react";
import type { ProjectFileInput } from "@/lib/security/scanner";

type TypeScriptApi = typeof import("typescript");

let cachedTs: TypeScriptApi | null | undefined;
function loadTypeScript(): TypeScriptApi | null {
  if (cachedTs !== undefined) return cachedTs;
  try {
    const req = createRequire(import.meta.url);
    cachedTs = req("typescript") as TypeScriptApi;
  } catch {
    cachedTs = null;
  }
  return cachedTs;
}

const AMBIENT_ALLOWED_NAMES = new Set([
  "React",
  "JSX",
  "NodeJS",
  "process",
  "require",
  "module",
  "exports",
  "global",
  "Buffer",
  "__dirname",
  "__filename",
]);

const VALID_LUCIDE_EXPORTS = new Set(Object.keys(LucideIcons));

const LUCIDE_ALIAS_FALLBACKS: Record<string, string> = {
  Google: "Globe",
  GitHub: "Github",
  ChartBar: "BarChart",
  ChartBar2: "BarChart2",
  ChartBar3: "BarChart3",
  BarChart4: "BarChart3",
  XCircle2: "XCircle",
  CheckCircle: "CheckCircle2",
  TrendingUp2: "TrendingUp",
  ArrowRight2: "ArrowRight",
  UserCheck2: "UserCheck",
  Users2: "Users",
  Settings2Icon: "Settings2",
  Close: "X",
};

export function repairLucideImports(source: string): {
  code: string;
  repaired: Array<{ invalid: string; replacement: string }>;
} {
  const repaired: Array<{ invalid: string; replacement: string }> = [];
  // Match only a single named import clause without crossing `}` or `;` into earlier imports.
  const importRe = /\bimport\s+(?!type\b)\{([^};]*)\}\s*from\s+(["']lucide-react["'])/g;

  const code = source.replace(importRe, (fullMatch, specBody: string, quoteSpec: string) => {
    if (/\b(?:import|from)\b/.test(specBody)) {
      return fullMatch;
    }
    const parts = specBody.split(",");
    let changed = false;
    const rewritten = parts.map((rawPart) => {
      const leading = rawPart.match(/^\s*/)?.[0] ?? "";
      const trailing = rawPart.match(/\s*$/)?.[0] ?? "";
      const trimmed = rawPart.trim();
      if (!trimmed || trimmed.startsWith("type ")) {
        return rawPart;
      }
      const asMatch = trimmed.match(/^([A-Za-z0-9_$]+)(?:\s+as\s+([A-Za-z0-9_$]+))?$/);
      if (!asMatch) {
        return rawPart;
      }
      const [, importedName, explicitAlias] = asMatch;
      if (VALID_LUCIDE_EXPORTS.has(importedName)) {
        return rawPart;
      }
      const candidate = LUCIDE_ALIAS_FALLBACKS[importedName];
      const replacement =
        candidate && VALID_LUCIDE_EXPORTS.has(candidate)
          ? candidate
          : VALID_LUCIDE_EXPORTS.has("Sparkles")
          ? "Sparkles"
          : "Circle";
      const localBinding = explicitAlias || importedName;
      repaired.push({ invalid: importedName, replacement });
      changed = true;
      return `${leading}${replacement} as ${localBinding}${trailing}`;
    });

    if (!changed) {
      return fullMatch;
    }
    return `import {${rewritten.join(",")}} from ${quoteSpec}`;
  });

  return { code, repaired };
}

export function validateLucideImports(
  files: ProjectFileInput[]
): Array<{ file: string; line: number; text: string }> {
  const errors: Array<{ file: string; line: number; text: string }> = [];
  const importRe = /\bimport\s+(?!type\b)\{([^};]*)\}\s*from\s+["']lucide-react["']/g;

  for (const file of files) {
    if (!/\.(tsx|ts|jsx|js)$/.test(file.path)) continue;
    importRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(file.content)) !== null) {
      if (/\b(?:import|from)\b/.test(m[1] ?? "")) continue;
      const lineNum = file.content.slice(0, m.index).split(/\r?\n/).length;
      const specifiers = (m[1] ?? "").split(",");
      for (const rawSpec of specifiers) {
        const trimmed = rawSpec.trim();
        if (!trimmed || trimmed.startsWith("type ")) continue;
        const importedName = trimmed.split(/\s+as\s+/)[0]?.trim();
        if (!importedName || VALID_LUCIDE_EXPORTS.has(importedName)) continue;
        errors.push({
          file: file.path,
          line: lineNum,
          text: `Invalid lucide-react export "${importedName}". Use a valid icon export from lucide-react (e.g., BarChart2, BarChart3, XCircle, CheckCircle2).`,
        });
      }
    }
  }
  return errors;
}

export function validateUndeclaredIdentifiers(
  files: ProjectFileInput[]
): Array<{ file: string; line: number; text: string }> {
  const ts = loadTypeScript();
  if (!ts) return [];

  const sourceFiles = files.filter(
    (f) =>
      /\.(tsx|ts|jsx|js)$/.test(f.path) &&
      !f.path.startsWith("api/") &&
      !f.path.startsWith("src/app/api/")
  );
  if (sourceFiles.length === 0) return [];

  const virtualFiles = new Map<string, string>();
  const pathLookup = new Map<string, string>();
  for (const f of sourceFiles) {
    const norm = normalizePath(f.path);
    const vPath = `/${norm}`;
    virtualFiles.set(vPath, f.content);
    pathLookup.set(vPath, norm);
  }
  const ambientPath = "/__buildora_ambient__.d.ts";
  virtualFiles.set(
    ambientPath,
    "declare var React: any;\ndeclare namespace JSX { interface IntrinsicElements { [elemName: string]: any; } }\n"
  );

  const compilerOptions = {
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowJs: true,
    skipLibCheck: true,
    noEmit: true,
    lib: ["lib.es2020.d.ts", "lib.dom.d.ts"],
  };

  try {
    const host = ts.createCompilerHost(compilerOptions);
    const origGetSourceFile = host.getSourceFile.bind(host);
    const origFileExists = host.fileExists.bind(host);
    host.fileExists = (p) => virtualFiles.has(p) || origFileExists(p);
    host.readFile = (p) => virtualFiles.get(p) ?? ts.sys.readFile(p);
    host.getSourceFile = (p, lang) => {
      const content = virtualFiles.get(p);
      if (content !== undefined) {
        return ts.createSourceFile(p, content, lang, true);
      }
      return origGetSourceFile(p, lang);
    };

    const program = ts.createProgram(Array.from(virtualFiles.keys()), compilerOptions, host);
    const diags = ts.getPreEmitDiagnostics(program);
    const errors: Array<{ file: string; line: number; text: string }> = [];
    const seen = new Set<string>();

    for (const d of diags) {
      if (d.code !== 2304 && d.code !== 2552) continue;
      if (!d.file) continue;
      const origPath = pathLookup.get(d.file.fileName);
      if (!origPath) continue;
      const message = ts.flattenDiagnosticMessageText(d.messageText, " ");
      const missingName = message.match(/Cannot find name '([^']+)'/)?.[1];
      if (missingName && AMBIENT_ALLOWED_NAMES.has(missingName)) continue;
      const pos = d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : null;
      const line = pos ? pos.line + 1 : 1;
      const sig = `${origPath}:${line}:${missingName || message}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      errors.push({
        file: origPath,
        line,
        text: missingName
          ? `Undeclared identifier "${missingName}" (${message}). Define, compute, or import "${missingName}" before referencing it.`
          : message,
      });
    }
    return errors;
  } catch {
    return [];
  }
}

export interface BundleCompileResult {
  success: boolean;
  html: string;
  errors: Array<{ file: string; line: number; text: string }>;
  warnings: Array<{ file: string; line: number; text: string }>;
  fileCount: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizePath(p: string): string {
  return p.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

function resolveRelative(fromDir: string, target: string): string[] {
  const baseParts = fromDir ? fromDir.split("/").filter(Boolean) : [];
  for (const part of target.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") baseParts.pop();
    else baseParts.push(part);
  }
  const resolved = baseParts.join("/");
  return [
    resolved,
    `${resolved}.tsx`,
    `${resolved}.ts`,
    `${resolved}.jsx`,
    `${resolved}.js`,
    `${resolved}.css`,
    `${resolved}/index.tsx`,
    `${resolved}/index.ts`,
    `${resolved}/index.jsx`,
    `${resolved}/index.js`,
  ];
}

function hasReactAppEntry(fileMap: Map<string, ProjectFileInput>): boolean {
  for (const file of fileMap.values()) {
    if (file.path.startsWith("api/") || file.path.startsWith("src/app/api/")) {
      continue;
    }
    if (/\.(tsx|jsx|ts)$/i.test(file.path)) {
      return true;
    }
    if (
      file.path.endsWith(".js") &&
      /(?:from\s+["']react["']|require\(["']react["']\)|export\s+default\s+function\s+[A-Z])/.test(
        file.content
      )
    ) {
      return true;
    }
  }
  return false;
}

function bundleStaticHtmlWorkspace(
  fileMap: Map<string, ProjectFileInput>,
  indexHtmlFile: ProjectFileInput
): BundleCompileResult {
  const cssFiles = Array.from(fileMap.values())
    .filter((f) => f.path.endsWith(".css"))
    .map((f) => `<style>\n${f.content.replace(/<\/style>/gi, "<\\/style>")}\n</style>`)
    .join("\n");

  const jsFiles = Array.from(fileMap.values())
    .filter(
      (f) =>
        f.path.endsWith(".js") &&
        !f.path.startsWith("api/") &&
        !f.path.startsWith("src/app/api/")
    )
    .map((f) => `<script>\n${f.content.replace(/<\/script>/gi, "<\\/script>")}\n</script>`)
    .join("\n");

  let html = indexHtmlFile.content
    // Strip relative stylesheet links / local script tags that exist in the workspace so inlined assets don't double-load or 404
    .replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi, (full, href: string) => {
      const cleanHref = normalizePath(href.split("?")[0]);
      return fileMap.has(cleanHref) || fileMap.has(`public/${cleanHref}`) ? "" : full;
    })
    .replace(/<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (full, src: string) => {
      const cleanSrc = normalizePath(src.split("?")[0]);
      return fileMap.has(cleanSrc) || fileMap.has(`public/${cleanSrc}`) ? "" : full;
    });

  const headInjection = `${cssFiles}\n${buildErrorBridgeScript()}`;
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${headInjection}\n</head>`);
  } else if (/<body\b[^>]*>/i.test(html)) {
    html = html.replace(/<body\b[^>]*>/i, `<head>\n${headInjection}\n</head>\n$&`);
  } else {
    html = `${headInjection}\n${html}`;
  }

  if (jsFiles) {
    if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, `${jsFiles}\n</body>`);
    } else {
      html = `${html}\n${jsFiles}`;
    }
  }

  return {
    success: true,
    html,
    errors: [],
    warnings: [],
    fileCount: fileMap.size,
  };
}

function pickEntryFile(fileMap: Map<string, ProjectFileInput>): string | null {
  const candidates = [
    "src/main.tsx",
    "src/index.tsx",
    "src/App.tsx",
    "src/app/page.tsx",
    "app/page.tsx",
    "src/pages/index.tsx",
    "pages/index.tsx",
    "index.tsx",
    "App.tsx",
    "src/App.jsx",
    "src/app/page.jsx",
    "app/page.jsx",
    "src/pages/index.jsx",
    "pages/index.jsx",
    "App.jsx",
    "src/main.js",
    "src/index.js",
    "index.js",
  ];
  for (const c of candidates) {
    if (fileMap.has(c)) return c;
  }
  for (const key of fileMap.keys()) {
    if (/\.(tsx|jsx|ts|js)$/.test(key) && !key.startsWith("api/") && !key.startsWith("src/app/api/")) {
      return key;
    }
  }
  return null;
}

function isNextPageStyle(entryPath: string, content: string): boolean {
  return (
    entryPath.endsWith("page.tsx") ||
    entryPath.endsWith("App.tsx") ||
    entryPath.endsWith("App.jsx") ||
    /export\s+default\s+function\s+/.test(content) ||
    /export\s+default\s+/.test(content)
  );
}

function buildErrorBridgeScript(): string {
  return `
  <script>
    function isExtensionNoise(msg, file) {
      var text = String(msg || "") + " " + String(file || "");
      return /MetaMask|chrome-extension:|moz-extension:|safari-extension:|ResizeObserver loop/i.test(text);
    }
    function showFallbackError(msg) {
      try {
        var root = document.getElementById("root");
        if (!root || root.childNodes.length > 0) return;
        var box = document.createElement("div");
        box.setAttribute("data-buildora-boot-error", "true");
        box.style.cssText = "padding:24px;margin:24px;border-radius:14px;border:1px solid #be123c;background:#fff1f2;color:#881337;font-family:ui-monospace,SFMono-Regular,monospace;font-size:13px;line-height:1.5;";
        var title = document.createElement("div");
        title.style.cssText = "font-weight:700;margin-bottom:8px;font-size:15px;";
        title.textContent = "Preview Runtime Error";
        var body = document.createElement("pre");
        body.style.cssText = "margin:0;white-space:pre-wrap;word-break:break-word;";
        body.textContent = String(msg || "Unknown runtime error");
        box.appendChild(title);
        box.appendChild(body);
        root.appendChild(box);
      } catch (_e) {}
    }
    window.addEventListener("error", function (event) {
      var target = event.target;
      if (target && target.tagName === "SCRIPT" && !event.message) {
        var src = target.src || "inline module";
        var loadMsg = "Failed to load script module: " + src;
        if (isExtensionNoise(loadMsg, src)) return;
        showFallbackError(loadMsg);
        window.parent && window.parent.postMessage({ type: "buildora:preview-error", message: loadMsg }, "*");
        return;
      }
      var msg = event.message || "Runtime error";
      if (isExtensionNoise(msg, event.filename)) return;
      showFallbackError(msg);
      window.parent && window.parent.postMessage({
        type: "buildora:preview-error",
        message: msg,
        line: event.lineno || 0
      }, "*");
    }, true);
    window.addEventListener("unhandledrejection", function (event) {
      var msg = (event.reason && event.reason.message) || String(event.reason || "Unhandled promise rejection");
      if (isExtensionNoise(msg, event.reason && event.reason.stack)) return;
      showFallbackError(msg);
      window.parent && window.parent.postMessage({
        type: "buildora:preview-error",
        message: msg
      }, "*");
    });

    (function () {
      var inspectorActive = false;
      var hoveredEl = null;
      var overlay = null;
      var badge = null;

      function ensureOverlay() {
        if (overlay) return;
        overlay = document.createElement("div");
        overlay.setAttribute("data-buildora-inspector", "true");
        overlay.style.cssText = "position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #0D343E;background:rgba(13,52,62,0.12);border-radius:4px;display:none;transition:all 60ms ease;";
        badge = document.createElement("div");
        badge.setAttribute("data-buildora-inspector", "true");
        badge.style.cssText = "position:fixed;pointer-events:none;z-index:2147483647;background:#0D343E;color:#fff;font:600 10px/1.2 monospace;padding:3px 6px;border-radius:4px;display:none;white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis;";
        document.documentElement.appendChild(overlay);
        document.documentElement.appendChild(badge);
      }

      function hideOverlay() {
        if (overlay) overlay.style.display = "none";
        if (badge) badge.style.display = "none";
        hoveredEl = null;
      }

      function computeSelector(el) {
        if (!el || el.nodeType !== 1) return "";
        if (el.id) return "#" + el.id;
        var parts = [];
        var curr = el;
        var depth = 0;
        while (curr && curr.nodeType === 1 && curr.tagName !== "HTML" && depth < 4) {
          var part = curr.tagName.toLowerCase();
          if (curr.id) {
            parts.unshift("#" + curr.id);
            break;
          }
          var cls = typeof curr.className === "string"
            ? curr.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2)
            : [];
          if (cls.length) part += "." + cls.join(".");
          parts.unshift(part);
          curr = curr.parentElement;
          depth += 1;
        }
        return parts.join(" > ");
      }

      function setInspector(active) {
        inspectorActive = Boolean(active);
        if (inspectorActive) {
          ensureOverlay();
          document.documentElement.style.cursor = "crosshair";
        } else {
          hideOverlay();
          document.documentElement.style.cursor = "";
        }
      }

      window.addEventListener("message", function (event) {
        if (event.data && event.data.type === "buildora:inspector-toggle") {
          setInspector(Boolean(event.data.active));
        }
      });

      document.addEventListener("mousemove", function (event) {
        if (!inspectorActive) return;
        var target = event.target;
        if (!target || target.getAttribute && target.getAttribute("data-buildora-inspector")) return;
        if (target === document.documentElement || target === document.body) {
          hideOverlay();
          return;
        }
        hoveredEl = target;
        ensureOverlay();
        var rect = target.getBoundingClientRect();
        overlay.style.display = "block";
        overlay.style.top = rect.top + "px";
        overlay.style.left = rect.left + "px";
        overlay.style.width = rect.width + "px";
        overlay.style.height = rect.height + "px";

        var label = target.tagName.toLowerCase() + (target.id ? "#" + target.id : "");
        var cls = typeof target.className === "string" ? target.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join(".") : "";
        if (cls) label += "." + cls;
        badge.textContent = label;
        badge.style.display = "block";
        badge.style.left = Math.max(4, Math.min(rect.left, window.innerWidth - 220)) + "px";
        badge.style.top = Math.max(4, rect.top > 24 ? rect.top - 22 : rect.bottom + 4) + "px";
      }, true);

      document.addEventListener("click", function (event) {
        if (!inspectorActive) return;
        event.preventDefault();
        event.stopPropagation();
        var el = hoveredEl || event.target;
        if (!el || el.nodeType !== 1) return;
        var info = {
          type: "buildora:element-selected",
          tag: el.tagName.toLowerCase(),
          id: el.id || "",
          classes: typeof el.className === "string" ? el.className.trim().slice(0, 140) : "",
          text: String(el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 80),
          selector: computeSelector(el)
        };
        setInspector(false);
        window.parent && window.parent.postMessage(info, "*");
      }, true);

      document.addEventListener("keydown", function (event) {
        if (inspectorActive && event.key === "Escape") {
          setInspector(false);
          window.parent && window.parent.postMessage({ type: "buildora:inspector-cancelled" }, "*");
        }
      });
    })();
  </script>`;
}

function extractSafeTailwindConfig(
  files: ProjectFileInput[]
): Record<string, unknown> | null {
  const ts = loadTypeScript();
  if (!ts) return null;
  const cfgFile = files.find((f) =>
    /(^|\/)tailwind\.config\.(js|mjs|cjs|ts)$/i.test(normalizePath(f.path))
  );
  if (!cfgFile) return null;

  const evalLiteral = (node: import("typescript").Expression, depth = 0): unknown => {
    if (depth > 8) return undefined;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      return node.text;
    }
    if (ts.isNumericLiteral(node)) {
      return Number(node.text);
    }
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (node.kind === ts.SyntaxKind.NullKeyword) return null;
    if (ts.isArrayLiteralExpression(node)) {
      const arr: unknown[] = [];
      for (const el of node.elements) {
        const val = evalLiteral(el, depth + 1);
        if (val !== undefined) arr.push(val);
      }
      return arr;
    }
    if (ts.isObjectLiteralExpression(node)) {
      const obj: Record<string, unknown> = {};
      for (const prop of node.properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        const name = ts.isIdentifier(prop.name)
          ? prop.name.text
          : ts.isStringLiteral(prop.name) || ts.isNumericLiteral(prop.name)
          ? prop.name.text
          : null;
        if (!name) continue;
        const val = evalLiteral(prop.initializer, depth + 1);
        if (val !== undefined) obj[name] = val;
      }
      return obj;
    }
    if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node) || ts.isSatisfiesExpression(node)) {
      return evalLiteral(node.expression, depth + 1);
    }
    return undefined;
  };

  try {
    const sf = ts.createSourceFile(cfgFile.path, cfgFile.content, ts.ScriptTarget.ES2020, true);
    let rootObj: import("typescript").ObjectLiteralExpression | null = null;
    for (const stmt of sf.statements) {
      if (ts.isExportAssignment(stmt) && ts.isObjectLiteralExpression(stmt.expression)) {
        rootObj = stmt.expression;
        break;
      }
      if (
        ts.isExpressionStatement(stmt) &&
        ts.isBinaryExpression(stmt.expression) &&
        stmt.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isObjectLiteralExpression(stmt.expression.right) &&
        stmt.expression.left.getText(sf).includes("module.exports")
      ) {
        rootObj = stmt.expression.right;
        break;
      }
    }
    if (!rootObj) return null;

    const safeOut: Record<string, unknown> = {};
    for (const prop of rootObj.properties) {
      if (!ts.isPropertyAssignment(prop)) continue;
      const key = ts.isIdentifier(prop.name)
        ? prop.name.text
        : ts.isStringLiteral(prop.name)
        ? prop.name.text
        : null;
      if (key === "darkMode" || key === "theme") {
        const val = evalLiteral(prop.initializer);
        if (val !== undefined) safeOut[key] = val;
      }
    }
    return Object.keys(safeOut).length > 0 ? safeOut : null;
  } catch {
    return null;
  }
}

/**
 * Compiles and bundles real project files from PostgreSQL using esbuild
 * into a self-contained HTML application for sandboxed live execution.
 */
export async function bundleProjectPreview(
  files: ProjectFileInput[],
  projectName = "Buildora Preview"
): Promise<BundleCompileResult> {
  const fileMap = new Map<string, ProjectFileInput>();
  for (const f of files) {
    fileMap.set(normalizePath(f.path), {
      ...f,
      path: normalizePath(f.path),
    });
  }

  const errors: BundleCompileResult["errors"] = [];
  const warnings: BundleCompileResult["warnings"] = [];

  if (fileMap.size === 0) {
    return {
      success: false,
      fileCount: 0,
      errors: [{ file: "workspace", line: 0, text: "Project has no files yet. Ask the AI Builder to generate your application." }],
      warnings: [],
      html: `<!DOCTYPE html><html><body style="font-family:sans-serif;background:#efece6;color:#141414;padding:40px;"><h2>No files generated yet</h2><p>Send a prompt to the Buildora AI Builder to generate source files.</p></body></html>`,
    };
  }

  // Prefer static HTML workspaces when index.html exists without React/TS/JSX files
  const indexHtmlFile = fileMap.get("index.html") ?? fileMap.get("public/index.html");
  if (indexHtmlFile && !hasReactAppEntry(fileMap)) {
    return bundleStaticHtmlWorkspace(fileMap, indexHtmlFile);
  }

  // React/TSX/JSX entry compilation
  const entry = pickEntryFile(fileMap);

  if (!entry && indexHtmlFile) {
    return bundleStaticHtmlWorkspace(fileMap, indexHtmlFile);
  }

  if (!entry) {
    return {
      success: false,
      fileCount: fileMap.size,
      errors: [{ file: "workspace", line: 0, text: "No entry TSX/JSX/JS/HTML file found to mount preview." }],
      warnings: [],
      html: `<!DOCTYPE html><html><body style="font-family:system-ui,-apple-system,sans-serif;background:#fafafa;color:#111827;padding:40px;"><div style="max-width:460px;margin:24px auto;background:#fff;border:1px solid #e5e7eb;border-radius:20px;padding:28px;"><h3 style="margin:0 0 8px;font-size:17px;">Frontend Entry Pending</h3><p style="margin:0;color:#6b7280;font-size:13px;line-height:1.5;">Create or generate <code>src/App.tsx</code> or <code>index.html</code> from the AI Architect panel to run the interactive preview.</p></div></body></html>`,
    };
  }

  // Auto-repair unknown lucide-react exports happens cleanly during load below
  // while keeping validateLucideImports() available for strict audits/training.

  // Validate syntax on non-entry backend / SQL / JSON files as well
  for (const file of fileMap.values()) {
    if (file.path.endsWith(".json")) {
      try {
        JSON.parse(file.content);
      } catch (e) {
        errors.push({
          file: file.path,
          line: 1,
          text: e instanceof Error ? e.message : "Invalid JSON",
        });
      }
    } else if (file.path !== entry && /\.(ts|tsx|js|jsx)$/.test(file.path)) {
      try {
        await esbuild.transform(file.content, {
          loader: file.path.endsWith(".tsx")
            ? "tsx"
            : file.path.endsWith(".ts")
            ? "ts"
            : file.path.endsWith(".jsx")
            ? "jsx"
            : "js",
          sourcefile: file.path,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Syntax error";
        errors.push({ file: file.path, line: 1, text: msg });
      }
    }
  }

  const collectedCss: string[] = [];
  for (const file of fileMap.values()) {
    if (file.path.endsWith(".css")) {
      // Strip Tailwind v4 @import directives and break </style sequences inside CSS
      const cleaned = file.content
        .replace(/@import\s+["']tailwindcss["'];?/g, "")
        .replace(/@tailwind\s+[^;]+;/g, "")
        .replace(/<\/style/gi, "/* <\\/style */");
      collectedCss.push(cleaned);
    }
  }

  const entryContent = fileMap.get(entry)?.content ?? "";
  const virtualBootstrapId = "__buildora_bootstrap__.tsx";

  const needsMountWrapper =
    isNextPageStyle(entry, entryContent) &&
    !entryContent.includes("createRoot(") &&
    !entryContent.includes("ReactDOM.render(");

  // Use the real entry path when mounting directly (e.g. src/main.tsx) so relative
  // imports like "./App" resolve against "src/" instead of the virtual root!
  const effectiveEntryId = needsMountWrapper ? virtualBootstrapId : entry;

  const bootstrapSource = needsMountWrapper
    ? `import React from "react";
import { createRoot } from "react-dom/client";
import * as EntryMod from "./${entry}";

const mod = EntryMod as Record<string, any>;
const RootComponent =
  mod["default"] ||
  mod["App"] ||
  mod["Home"] ||
  mod["Page"] ||
  mod["Dashboard"] ||
  Object.values(mod).find((v) => typeof v === "function" && /^[A-Z]/.test(v.name || "")) ||
  Object.values(mod).find((v) => typeof v === "function");

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    window.parent && window.parent.postMessage({ type: "buildora:preview-error", message: error.message }, "*");
  }
  render() {
    if (this.state.error) {
      return React.createElement("div", { style: { padding: 24, fontFamily: "monospace", color: "#6F0D10", background: "#EFECE6", minHeight: "100vh" } },
        React.createElement("h2", null, "Runtime Render Error"),
        React.createElement("pre", { style: { whiteSpace: "pre-wrap", marginTop: 12 } }, this.state.error.message)
      );
    }
    return this.props.children;
  }
}

const mountEl = document.getElementById("root") || document.body.appendChild(document.createElement("div"));
if (RootComponent) {
  createRoot(mountEl).render(
    React.createElement(ErrorBoundary, null, React.createElement(RootComponent))
  );
} else {
  mountEl.innerHTML = "<div style='padding:24px;font-family:sans-serif'>Entry file loaded, but no default React component export was found.</div>";
}
`
    : entryContent;

  const virtualPlugin: esbuild.Plugin = {
    name: "buildora-virtual-fs",
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        if (args.path === effectiveEntryId) {
          return { path: effectiveEntryId, namespace: "virtual" };
        }

        // Built-in browser shims for Next.js framework imports inside live preview
        if (args.path === "next/navigation") {
          return { path: "__next_navigation__", namespace: "shim" };
        }
        if (args.path === "next/link") {
          return { path: "__next_link__", namespace: "shim" };
        }
        if (args.path === "next/image") {
          return { path: "__next_image__", namespace: "shim" };
        }
        if (args.path === "next/head") {
          return { path: "__next_head__", namespace: "shim" };
        }

        // External browser ESM imports mapped via esm.sh in browser
        if (
          args.path === "react" ||
          args.path === "react-dom" ||
          args.path === "react-dom/client" ||
          args.path === "react/jsx-runtime" ||
          args.path === "lucide-react" ||
          args.path.startsWith("https://")
        ) {
          return { path: args.path, external: true };
        }

        // Resolve @/ alias or relative paths against in-memory DB files
        let candidateList: string[] = [];
        if (args.path.startsWith("@/")) {
          const sub = args.path.slice(2);
          candidateList = [
            ...resolveRelative("src", sub),
            ...resolveRelative("", sub),
          ];
        } else if (args.path.startsWith(".")) {
          const importerDir = args.importer.includes("/")
            ? args.importer.slice(0, args.importer.lastIndexOf("/"))
            : "";
          candidateList = resolveRelative(importerDir, args.path);
        } else {
          return { path: args.path, external: true };
        }

        for (const candidate of candidateList) {
          if (fileMap.has(candidate)) {
            return { path: candidate, namespace: "virtual" };
          }
        }

        // Fallback stub for missing css files so styling remains inspectable
        if (args.path.endsWith(".css")) {
          return { path: args.path, namespace: "empty-css" };
        }

        // Never silently externalize unresolved local/alias imports — fail loudly so
        // missing files or bad paths are surfaced and auto-repaired instead of rendering blank!
        return {
          errors: [
            {
              text: `Unresolved local import "${args.path}" from "${args.importer || entry}". Verify the file exists and its relative path/extension is correct.`,
            },
          ],
        };
      });

      build.onLoad({ filter: /.*/, namespace: "shim" }, (args) => {
        if (args.path === "__next_navigation__") {
          return {
            loader: "ts",
            contents: `
              export function useRouter() {
                return {
                  push: (url: string) => { if (typeof window !== "undefined") window.location.hash = url; },
                  replace: (url: string) => { if (typeof window !== "undefined") window.location.hash = url; },
                  refresh: () => {},
                  back: () => { if (typeof window !== "undefined") window.history.back(); },
                };
              }
              export function usePathname() { return typeof window !== "undefined" ? window.location.pathname : "/"; }
              export function useSearchParams() { return new URLSearchParams(typeof window !== "undefined" ? window.location.search : ""); }
              export function redirect(url: string) { if (typeof window !== "undefined") window.location.hash = url; }
              export function notFound() {}
            `,
          };
        }
        if (args.path === "__next_link__") {
          return {
            loader: "tsx",
            contents: `import React from "react"; export default function Link({ href = "#", children, ...props }: any) { return <a href={href} {...props}>{children}</a>; }`,
          };
        }
        if (args.path === "__next_image__") {
          return {
            loader: "tsx",
            contents: `import React from "react"; export default function Image({ src = "", alt = "", fill, priority, unoptimized, ...props }: any) { return <img src={src} alt={alt} {...props} />; }`,
          };
        }
        return {
          loader: "tsx",
          contents: `import React from "react"; export default function Head({ children }: any) { return <>{children}</>; }`,
        };
      });

      build.onLoad({ filter: /.*/, namespace: "empty-css" }, () => ({
        contents: "",
        loader: "js",
      }));

      build.onLoad({ filter: /.*/, namespace: "virtual" }, async (args) => {
        if (args.path === virtualBootstrapId) {
          return { contents: bootstrapSource, loader: "tsx" };
        }
        const file = fileMap.get(args.path);
        if (!file) {
          return { errors: [{ text: `File not found in project: ${args.path}` }] };
        }
        if (file.path.endsWith(".css")) {
          // CSS files are collected separately and inlined into <style> in the preview HTML;
          // returning loader: "js" avoids esbuild's "without an output path configured" error.
          return { contents: "", loader: "js" };
        }
        const ext = file.path.split(".").pop()?.toLowerCase();
        const loader: esbuild.Loader =
          ext === "tsx"
            ? "tsx"
            : ext === "ts"
            ? "ts"
            : ext === "jsx"
            ? "jsx"
            : ext === "json"
            ? "json"
            : "js";

        // Strip Next.js "use client" / next/link shims and auto-repair missing lucide-react icon exports
        let transformedInput = file.content
          .replace(/^['"]use client['"];?\s*/gm, "")
          .replace(/import\s+Link\s+from\s+['"]next\/link['"];?/g, 'const Link = ({ href = "#", children, ...props }: any) => React.createElement("a", { href, ...props }, children);');

        const repairedLucide = repairLucideImports(transformedInput);
        if (repairedLucide.repaired.length > 0) {
          transformedInput = repairedLucide.code;
          for (const item of repairedLucide.repaired) {
            warnings.push({
              file: file.path,
              line: 1,
              text: `Substituted unavailable lucide-react export "${item.invalid}" with "${item.replacement}" for preview safety.`,
            });
          }
        }

        if (
          transformedInput.includes("React.createElement") &&
          !/import\s+React\b/.test(transformedInput)
        ) {
          transformedInput = `import React from "react";\n${transformedInput}`;
        }

        if (loader !== "json") {
          let parsesCleanly = false;
          try {
            await esbuild.transform(transformedInput, {
              loader,
              sourcefile: file.path,
            });
            parsesCleanly = true;
          } catch {
            // Do not append synthetic export shims onto broken/truncated source code,
            // so esbuild reports the accurate syntax/EOF error at the real line.
            parsesCleanly = false;
          }

          if (parsesCleanly) {
            if (!/\bexport\s+default\b/.test(transformedInput)) {
              const namedCompMatch = transformedInput.match(
                /\bexport\s+(?:async\s+)?(?:function|const|class)\s+([A-Z][A-Za-z0-9_$]*)\b/
              );
              if (namedCompMatch) {
                transformedInput = `${transformedInput}\nexport default ${namedCompMatch[1]};\n`;
              }
            } else {
              const defaultFnMatch = transformedInput.match(
                /\bexport\s+default\s+(?:async\s+)?(?:function|class)\s+([A-Z][A-Za-z0-9_$]*)\b/
              );
              if (defaultFnMatch) {
                const name = defaultFnMatch[1];
                const alreadyNamedRe = new RegExp(
                  `\\bexport\\s+(?:async\\s+)?(?:function|const|let|class)\\s+${name}\\b|\\bexport\\s*\\{[^}]*\\b${name}\\b`
                );
                if (!alreadyNamedRe.test(transformedInput)) {
                  transformedInput = `${transformedInput}\nexport { ${name} };\n`;
                }
              }
            }
          }
        }

        return { contents: transformedInput, loader };
      });
    },
  };

  try {
    const result = await esbuild.build({
      entryPoints: [effectiveEntryId],
      bundle: true,
      write: false,
      format: "esm",
      platform: "browser",
      target: ["es2020"],
      jsx: "automatic",
      plugins: [virtualPlugin],
      logLevel: "silent",
    });

    for (const w of result.warnings) {
      warnings.push({
        file: w.location?.file ?? entry,
        line: w.location?.line ?? 0,
        text: w.text,
      });
    }

    const jsBundle = result.outputFiles?.[0]?.text ?? "";
    const escapedJs = jsBundle.replace(/<\/script>/gi, "<\\/script>");

    // Auto-resolve any external bare npm packages imported by the compiled bundle via esm.sh
    const extraImports: Record<string, string> = {};
    const importSpecRe = /\bfrom\s*["']([^"'.][^"']*)["']|import\s*\(\s*["']([^"'.][^"']*)["']\s*\)/g;
    const reservedSpecs = new Set([
      "react",
      "react/jsx-runtime",
      "react-dom",
      "react-dom/client",
      "lucide-react",
    ]);
    let specMatch: RegExpExecArray | null;
    while ((specMatch = importSpecRe.exec(jsBundle)) !== null) {
      const spec = (specMatch[1] || specMatch[2] || "").trim();
      if (
        spec &&
        !reservedSpecs.has(spec) &&
        !spec.startsWith("https://") &&
        !spec.startsWith("http://") &&
        /^[a-z0-9@][a-z0-9._/-]*$/i.test(spec)
      ) {
        extraImports[spec] = `https://esm.sh/${spec}?external=react,react-dom`;
      }
    }

    const importMap = {
      imports: {
        react: "https://esm.sh/react@19.1.0",
        "react/jsx-runtime": "https://esm.sh/react@19.1.0/jsx-runtime",
        "react-dom": "https://esm.sh/react-dom@19.1.0",
        "react-dom/client": "https://esm.sh/react-dom@19.1.0/client",
        "lucide-react": "https://esm.sh/lucide-react@0.511.0?external=react",
        ...extraImports,
      },
    };

    const tailwindConfigObj = extractSafeTailwindConfig(Array.from(fileMap.values()));
    const tailwindConfigScript = tailwindConfigObj
      ? `<script>tailwind.config = ${JSON.stringify(tailwindConfigObj).replace(/</g, "\\u003c")};</script>`
      : "";
    const htmlDarkClass =
      indexHtmlFile && /<html[^>]*\bclass=["'][^"']*\bdark\b/i.test(indexHtmlFile.content)
        ? ' class="dark"'
        : tailwindConfigObj?.darkMode === "class"
        ? ' class="dark"'
        : "";

    const html = `<!DOCTYPE html>
<html lang="en"${htmlDarkClass}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(projectName)}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  ${tailwindConfigScript}
  <script type="importmap">
  ${JSON.stringify(importMap, null, 2)}
  </script>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
    }
    ${collectedCss.join("\n")}
  </style>
  ${buildErrorBridgeScript()}
</head>
<body>
  <div id="root"></div>
  <script type="module">
${escapedJs}
  </script>
</body>
</html>`;

    return {
      success: errors.length === 0,
      html,
      errors,
      warnings,
      fileCount: fileMap.size,
    };
  } catch (err: unknown) {
    const buildErr = err as { errors?: esbuild.Message[] };
    if (Array.isArray(buildErr.errors)) {
      for (const e of buildErr.errors) {
        errors.push({
          file: e.location?.file ?? entry,
          line: e.location?.line ?? 0,
          text: e.text,
        });
      }
    } else {
      errors.push({
        file: entry,
        line: 0,
        text: err instanceof Error ? err.message : "Failed to bundle preview",
      });
    }

    const errorListHtml = errors
      .map(
        (e) =>
          `<div style="padding:12px;border:1px solid #6F0D10;margin-bottom:8px;background:#fff;"><strong>${escapeHtml(e.file)}:${Number(e.line) || 0}</strong><pre style="margin:6px 0 0;white-space:pre-wrap;">${escapeHtml(e.text)}</pre></div>`
      )
      .join("");

    return {
      success: false,
      fileCount: fileMap.size,
      errors,
      warnings,
      html: `<!DOCTYPE html><html><body style="font-family:monospace;background:#EFECE6;color:#141414;padding:32px;"><h2 style="color:#6F0D10;">Compilation Failed</h2>${errorListHtml}</body></html>`,
    };
  }
}
