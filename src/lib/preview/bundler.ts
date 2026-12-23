import * as esbuild from "esbuild";
import type { ProjectFileInput } from "@/lib/security/scanner";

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
    window.addEventListener("error", function (event) {
      var msg = event.message || "Runtime error";
      if (isExtensionNoise(msg, event.filename)) return;
      window.parent && window.parent.postMessage({
        type: "buildora:preview-error",
        message: msg,
        line: event.lineno || 0
      }, "*");
    });
    window.addEventListener("unhandledrejection", function (event) {
      var msg = (event.reason && event.reason.message) || String(event.reason || "Unhandled promise rejection");
      if (isExtensionNoise(msg, event.reason && event.reason.stack)) return;
      window.parent && window.parent.postMessage({
        type: "buildora:preview-error",
        message: msg
      }, "*");
    });
  </script>`;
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

  // If pure static HTML project with no TS/TSX/JSX entry
  const entry = pickEntryFile(fileMap);
  const indexHtmlFile = fileMap.get("index.html") ?? fileMap.get("public/index.html");

  if (!entry && indexHtmlFile) {
    const cssFiles = Array.from(fileMap.values())
      .filter((f) => f.path.endsWith(".css"))
      .map((f) => `<style>\n${f.content}\n</style>`)
      .join("\n");
    const html = indexHtmlFile.content.replace(
      "</head>",
      `${cssFiles}\n${buildErrorBridgeScript()}\n</head>`
    );
    return {
      success: true,
      html,
      errors: [],
      warnings: [],
      fileCount: fileMap.size,
    };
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

  const bootstrapSource = needsMountWrapper
    ? `import React from "react";
import { createRoot } from "react-dom/client";
import * as EntryMod from "./${entry}";

const RootComponent =
  EntryMod.default ||
  EntryMod.App ||
  EntryMod.Home ||
  EntryMod.Page ||
  EntryMod.Dashboard ||
  Object.values(EntryMod).find((v) => typeof v === "function" && /^[A-Z]/.test(v.name || "")) ||
  Object.values(EntryMod).find((v) => typeof v === "function");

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
        if (args.path === virtualBootstrapId) {
          return { path: virtualBootstrapId, namespace: "virtual" };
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

        // Fallback stub for missing css or local helper imports so preview remains inspectable
        if (args.path.endsWith(".css")) {
          return { path: args.path, namespace: "empty-css" };
        }

        return { path: args.path, external: true };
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
        loader: "css",
      }));

      build.onLoad({ filter: /.*/, namespace: "virtual" }, (args) => {
        if (args.path === virtualBootstrapId) {
          return { contents: bootstrapSource, loader: "tsx" };
        }
        const file = fileMap.get(args.path);
        if (!file) {
          return { errors: [{ text: `File not found in project: ${args.path}` }] };
        }
        if (file.path.endsWith(".css")) {
          return { contents: "", loader: "css" };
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

        // Strip Next.js "use client" / next/link shims cleanly for sandboxed browser preview
        let transformedInput = file.content
          .replace(/^['"]use client['"];?\s*/gm, "")
          .replace(/import\s+Link\s+from\s+['"]next\/link['"];?/g, 'const Link = ({ href = "#", children, ...props }: any) => React.createElement("a", { href, ...props }, children);');

        if (
          transformedInput.includes("React.createElement") &&
          !/import\s+React\b/.test(transformedInput)
        ) {
          transformedInput = `import React from "react";\n${transformedInput}`;
        }

        return { contents: transformedInput, loader };
      });
    },
  };

  try {
    const result = await esbuild.build({
      entryPoints: [virtualBootstrapId],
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

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(projectName)}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script type="importmap">
  ${JSON.stringify(importMap, null, 2)}
  </script>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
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
