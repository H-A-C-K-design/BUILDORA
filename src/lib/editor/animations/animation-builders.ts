import type { AnimationEffectItem, AnimationEffectSpec } from "./types.ts";
import type { UploadedAnimationEntry } from "./uploaded-registry.ts";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toPascalCase(name: string): string {
  const cleaned = name
    .replace(/°/g, "Deg")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  return /^[0-9]/.test(cleaned) ? `Anim${cleaned}` : cleaned;
}

function buildRealisticSubjectJsx(spec: AnimationEffectSpec, cls: string): string {
  const n = spec.name.toLowerCase();
  const c = spec.category;

  if (c === "Text Animations" || n.includes("hero text") || n.includes("text reveal")) {
    return `<h2 className="text-3xl font-bold tracking-tight text-slate-900 ${cls}">
        Build polished interfaces.
      </h2>`;
  }
  if (c === "Button Animations" || n.includes("like button") || n.includes("copy success")) {
    return `<button
        type="button"
        className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-5 py-2.5 text-sm font-semibold shadow-sm ${cls}"
      >
        <span>${spec.name}</span>
        <ArrowRight className="w-4 h-4" />
      </button>`;
  }
  if (c === "Loading Animations") {
    if (n.includes("linear") || n.includes("skeleton") || n.includes("shimmer")) {
      return `<div className="h-3 w-56 rounded-full bg-slate-200 overflow-hidden">
        <div className="h-full w-full bg-gradient-to-r from-slate-200 via-slate-900 to-slate-200 bg-[length:200%_100%] ${cls}" />
      </div>`;
    }
    if (n.includes("dot")) {
      return `<div className="flex items-center gap-2">
        {[0, 140, 280].map((d) => (
          <span key={d} style={{ animationDelay: \`\${d}ms\` }} className="w-3 h-3 rounded-full bg-slate-900 ${cls}" />
        ))}
      </div>`;
    }
    return `<div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-slate-900 ${cls}" />`;
  }
  if (c === "Image Animations" || n.includes("hero image")) {
    return `<div className="overflow-hidden rounded-2xl border border-slate-200 w-full max-w-sm shadow-sm">
        <div className="h-44 bg-gradient-to-br from-[#0D343E] via-[#1C5B6A] to-[#6F0D10] flex items-end p-4 text-white ${cls}">
          <span className="text-sm font-semibold tracking-tight">${spec.name} Media Frame</span>
        </div>
      </div>`;
  }
  if (c === "Background Animations") {
    return `<div className="h-36 w-full rounded-2xl bg-gradient-to-r from-[#0D343E] via-[#6F0D10] to-[#2563EB] bg-[length:260%_260%] flex items-center justify-center text-white text-sm font-semibold ${cls}">
        Live ${spec.name} Canvas
      </div>`;
  }
  if (c === "Form Animations") {
    return `<label className="block max-w-xs space-y-1">
        <span className="text-xs font-semibold text-slate-700">Work email</span>
        <input
          type="email"
          defaultValue="team@buildora.dev"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 ${cls}"
        />
      </label>`;
  }
  if (c === "Dashboard Animations") {
    return `<div className="rounded-2xl bg-white border border-slate-200 p-4 max-w-xs space-y-2 shadow-sm ${cls}">
        <p className="text-xs text-slate-500 font-medium">Monthly Revenue</p>
        <p className="text-2xl font-bold text-slate-900 tabular-nums">$48,920</p>
        <div className="flex items-end gap-1.5 h-10 pt-1">
          <span className="w-4 h-1/2 rounded-t bg-slate-300" />
          <span className="w-4 h-3/4 rounded-t bg-slate-500" />
          <span className="w-4 h-2/3 rounded-t bg-slate-700" />
          <span className="w-4 h-full rounded-t bg-[#0D343E]" />
        </div>
      </div>`;
  }
  if (n.includes("marquee") || n.includes("logo slider")) {
    return `<div className="w-full overflow-hidden rounded-xl bg-slate-900 py-3 text-white text-xs font-semibold">
        <div className="flex w-max gap-8 whitespace-nowrap ${cls}">
          <span>BUILDORA</span><span>NEXT.JS</span><span>REACT</span><span>TAILWIND</span>
          <span>BUILDORA</span><span>NEXT.JS</span><span>REACT</span><span>TAILWIND</span>
        </div>
      </div>`;
  }
  if (c === "Icon Animations" || n.includes("heart")) {
    return `<div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-md ${cls}">
        <Sparkles className="w-6 h-6" />
      </div>`;
  }
  if (c === "Navigation Animations") {
    return `<nav className="rounded-2xl bg-white border border-slate-200 px-4 h-14 flex items-center justify-between shadow-sm ${cls}">
        <span className="font-bold text-sm text-slate-900">Buildora</span>
        <div className="flex gap-4 text-xs font-medium text-slate-600">
          <span>Home</span><span>Components</span><span>Docs</span>
        </div>
      </nav>`;
  }
  return `<div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm max-w-sm space-y-2 ${cls}">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#0D343E]">
          <Sparkles className="w-3.5 h-3.5" />
          ${spec.category}
        </span>
        <h3 className="text-base font-bold text-slate-900">${spec.name}</h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          Applied using uploaded Buildora class <code>.${cls}</code> with tunable CSS variables.
        </p>
      </div>`;
}

export function buildAnimationItem(
  spec: AnimationEffectSpec,
  uploaded: UploadedAnimationEntry,
  disambiguator = ""
): AnimationEffectItem {
  const baseName = `${toPascalCase(spec.name)}${disambiguator}`;
  const exportName = `${baseName}Effect`;
  const slug = toSlug(spec.name);
  const cls = uploaded.className;

  const code = `import React from "react";
import "./buildora-animations.css";

interface ${exportName}Props {
  children: React.ReactNode;
  className?: string;
  durationMs?: number;
  delayMs?: number;
  easing?: string;
  distancePx?: number;
  iterations?: string;
}

/**
 * ${spec.name} (#${spec.number} · ${spec.category})
 * Uses uploaded Buildora registry entry "${uploaded.name}" -> .${cls}
 */
export function ${exportName}({
  children,
  className = "",
  durationMs = ${spec.durationMs},
  delayMs = 0,
  easing = "${spec.easing}",
  distancePx = 24,
  iterations = "1",
}: ${exportName}Props) {
  return (
    <div
      className={\`${cls} \${className}\`}
      style={{
        ["--bld-duration" as string]: \`\${durationMs}ms\`,
        ["--bld-delay" as string]: \`\${delayMs}ms\`,
        ["--bld-ease" as string]: easing,
        ["--bld-distance" as string]: \`\${distancePx}px\`,
        animationIterationCount: iterations,
      }}
    >
      {children}
    </div>
  );
}
export default ${exportName};`;

  const needsArrow = spec.category === "Button Animations" || spec.name.toLowerCase().includes("like button") || spec.name.toLowerCase().includes("copy success");
  const subjectJsx = buildRealisticSubjectJsx(spec, cls);
  const iconImport = needsArrow
    ? `import { ArrowRight, RefreshCw } from "lucide-react";`
    : `import { RefreshCw, Sparkles } from "lucide-react";`;

  const exampleCode = `import React, { useRef } from "react";
${iconImport}
import { applyAnimation } from "./buildora-animations.js";

export function ${baseName}Example() {
  const targetRef = useRef<HTMLDivElement | null>(null);

  const replay = () => {
    if (!targetRef.current) return;
    applyAnimation(targetRef.current, "${uploaded.name}", {
      duration: ${spec.durationMs},
      delay: 0,
      easing: "${spec.easing}",
      iterations: "1",
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-4">
      <div ref={targetRef} className="${cls}">
        ${subjectJsx.replace(new RegExp(` ?${cls}`, "g"), "")}
      </div>
      <button
        type="button"
        onClick={replay}
        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Replay ${spec.name}
      </button>
    </div>
  );
}
export default ${baseName}Example;`;

  return {
    ...spec,
    id: `anim-${String(spec.number).padStart(3, "0")}-${slug}`,
    exportName,
    fileName: `src/components/animations/${exportName}.tsx`,
    bldName: uploaded.name,
    bldCategory: uploaded.category,
    bldClassName: cls,
    tags: [`.${cls}`, `${spec.durationMs}ms`, "Reduced Motion"],
    code,
    exampleCode,
  };
}
