import { ANIMATION_SPECS } from "./animations/animation-data.ts";
import { UPLOADED_BUILDORA_ANIMATIONS } from "./animations/uploaded-registry.ts";
import type { AnimationEffectSpec, ExactAnimationCategory } from "./animations/types.ts";

export interface InspirationSite {
  id: string;
  name: string;
  url: string;
  focus: string;
}

export const JITTER_TEMPLATES_URL = "https://jitter.video/templates/";

export const INSPIRATION_SITES: InspirationSite[] = [
  {
    id: "jitter",
    name: "Jitter Templates",
    url: "https://jitter.video/templates/",
    focus: "Product motion, logo stings, UI choreography & showreels",
  },
  {
    id: "magicui",
    name: "Magic UI",
    url: "https://github.com/magicuidesign/magicui",
    focus: "SaaS hero sections, marquees, border beams, meteors & orbiting rings",
  },
  {
    id: "animateui",
    name: "Animate UI",
    url: "https://github.com/imskyleen/animate-ui",
    focus: "Animated UI primitives, sliding tabs, switches, accordions & docks",
  },
  {
    id: "aceternity",
    name: "Aceternity UI",
    url: "https://ui.aceternity.com/",
    focus: "3D cards, scroll-stoppers & cinematic hero backgrounds",
  },
  {
    id: "reactbits",
    name: "React Bits",
    url: "https://github.com/DavidHDev/react-bits",
    focus: "Kinetic text reveals, spotlight/3D cards, magnets, sparks & aurora",
  },
  {
    id: "uiverse",
    name: "Uiverse",
    url: "https://uiverse.io/",
    focus: "CSS/Tailwind buttons, loaders, toggles & card states",
  },
  {
    id: "animista",
    name: "Animista",
    url: "https://animista.net/",
    focus: "CSS keyframe entrances, flips, rotations & slide presets",
  },
  {
    id: "kokonutui",
    name: "Kokonut UI",
    url: "https://kokonutui.com/",
    focus: "Modern dashboard widgets, inputs & interactive surfaces",
  },
];

export type MotionTemplateCategory = "All" | ExactAnimationCategory;

export type MotionPreviewKind =
  | "hero"
  | "device"
  | "logo"
  | "social"
  | "title"
  | "ad"
  | "branding"
  | "toast"
  | "chart"
  | "icons"
  | "button"
  | "text"
  | "background"
  | "showreel"
  | "card"
  | "loader"
  | "modal"
  | "form"
  | "nav"
  | "image";

export interface MotionTemplateItem {
  id: string;
  number: number;
  name: string;
  category: ExactAnimationCategory;
  description: string;
  durationMs: number;
  easing: string;
  bldName: string;
  bldClassName: string;
  bldClasses: string[];
  exportName: string;
  fileName: string;
  previewKind: MotionPreviewKind;
  referenceSite: string;
  referenceSiteId: string;
  referenceUrl: string;
  tags: string[];
  code: string;
  exampleCode: string;
}

const CATEGORY_SITE_MAP: Record<ExactAnimationCategory, string[]> = {
  "Fade Animations": ["animista", "jitter"],
  "Slide Animations": ["animista", "reactbits"],
  "Zoom Animations": ["animista", "aceternity"],
  "Bounce Animations": ["uiverse", "animista"],
  "Rotation Animations": ["animista", "uiverse"],
  "Flip Animations": ["aceternity", "animista"],
  "Text Animations": ["reactbits", "magicui"],
  "Button Animations": ["uiverse", "magicui"],
  "Navigation Animations": ["kokonutui", "magicui"],
  "Page Transition Animations": ["jitter", "aceternity"],
  "Card Animations": ["aceternity", "kokonutui"],
  "Loading Animations": ["uiverse", "kokonutui"],
  "Background Animations": ["magicui", "aceternity"],
  "3D Animations": ["aceternity", "reactbits"],
  "Hover Animations": ["reactbits", "uiverse"],
  "Scroll Animations": ["magicui", "aceternity"],
  "Image Animations": ["jitter", "aceternity"],
  "Icon Animations": ["jitter", "reactbits"],
  "Form Animations": ["kokonutui", "uiverse"],
  "Modal & Popup Animations": ["kokonutui", "jitter"],
  "Creative & Experimental Animations": ["reactbits", "aceternity"],
  "Micro-Interactions": ["reactbits", "uiverse"],
  "Dashboard Animations": ["kokonutui", "magicui"],
  "Advanced Motion Effects": ["jitter", "magicui"],
  "Special Website Effects": ["jitter", "aceternity"],
};

const SITE_BY_ID = new Map(INSPIRATION_SITES.map((s) => [s.id, s]));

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
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return /^[0-9]/.test(cleaned) ? `Motion${cleaned}` : cleaned;
}

function resolvePreviewKind(spec: AnimationEffectSpec): MotionPreviewKind {
  const n = spec.name.toLowerCase();
  const c = spec.category;

  if (n.includes("marquee") || n.includes("logo slider") || n.includes("storytelling") || n.includes("cinematic intro")) return "showreel";
  if (n.includes("logo")) return "logo";
  if (n.includes("device") || n.includes("split screen") || n.includes("perspective") || n.includes("3d carousel")) return "device";
  if (n.includes("chart") || n.includes("stat") || n.includes("number") || n.includes("progress bar") || n.includes("circular progress") || n.includes("dashboard")) return "chart";
  if (n.includes("social") || n.includes("like") || n.includes("heart") || n.includes("bookmark")) return "social";
  if (n.includes("hero") || n.includes("website transition") || n.includes("section")) return "hero";
  if (c === "Text Animations" || n.includes("typewriter") || n.includes("title") || n.includes("text")) return "text";
  if (c === "Button Animations" || n.includes("button") || n.includes("cta")) return "button";
  if (c === "Loading Animations" || n.includes("loader") || n.includes("spinner") || n.includes("skeleton") || n.includes("preloader")) return "loader";
  if (c === "Background Animations" || n.includes("aurora") || n.includes("mesh") || n.includes("starfield") || n.includes("blob") || n.includes("matrix") || n.includes("plasma") || n.includes("wave")) return "background";
  if (c === "Icon Animations" || n.includes("icon")) return "icons";
  if (c === "Form Animations" || n.includes("input") || n.includes("checkbox") || n.includes("radio") || n.includes("toggle") || n.includes("switch") || n.includes("stepper")) return "form";
  if (c === "Modal & Popup Animations" || n.includes("modal") || n.includes("popup") || n.includes("drawer") || n.includes("tooltip") || n.includes("toast") || n.includes("notification")) return "modal";
  if (c === "Navigation Animations" || n.includes("navbar") || n.includes("sidebar") || n.includes("menu") || n.includes("dock") || n.includes("hamburger") || n.includes("tab")) return "nav";
  if (c === "Image Animations" || n.includes("image") || n.includes("ken burns")) return "image";
  if (c === "Card Animations" || c === "Flip Animations" || c === "3D Animations" || n.includes("card")) return "card";
  if (spec.number % 7 === 0) return "branding";
  if (spec.number % 5 === 0) return "ad";
  if (spec.number % 3 === 0) return "title";
  if (spec.number % 2 === 0) return "toast";
  return "card";
}

function buildTemplateMarkup(
  spec: AnimationEffectSpec,
  cls: string,
  kind: MotionPreviewKind
): { icons: string[]; jsx: string } {
  const safeTitle = spec.name.replace(/["<>]/g, "");

  switch (kind) {
    case "device":
      return {
        icons: ["ShieldCheck"],
        jsx: `<div className="flex items-end justify-center gap-4 p-6 rounded-3xl bg-slate-100">
        <div className="w-64 rounded-2xl bg-white border border-slate-200 shadow-lg p-3 space-y-2 ${cls}">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          </div>
          <div className="h-24 rounded-xl bg-gradient-to-br from-[#0D343E] to-[#1C5B6A] p-3 text-white flex items-end justify-between">
            <span className="text-xs font-bold">${safeTitle}</span>
            <ShieldCheck className="w-4 h-4 text-teal-200" />
          </div>
        </div>
        <div className="w-20 h-36 rounded-2xl bg-slate-900 p-1.5 shadow-xl ${cls}">
          <div className="w-full h-full rounded-xl bg-gradient-to-b from-[#6F0D10] to-[#0D343E]" />
        </div>
      </div>`,
      };
    case "logo":
      return {
        icons: ["Sparkles"],
        jsx: `<div className="rounded-3xl bg-[#0D343E] text-white px-8 py-7 inline-flex items-center gap-3 shadow-lg ${cls}">
        <span className="w-11 h-11 rounded-full border-2 border-dashed border-white/40 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-amber-300" />
        </span>
        <div>
          <p className="text-sm font-bold tracking-[0.2em]">BUILDORA</p>
          <p className="text-[11px] text-teal-200">${safeTitle}</p>
        </div>
      </div>`,
      };
    case "social":
      return {
        icons: ["Heart", "MessageCircle", "Share2"],
        jsx: `<div className="w-64 rounded-3xl bg-gradient-to-br from-[#6F0D10] via-[#1E293B] to-[#0D343E] text-white p-5 space-y-3 shadow-xl ${cls}">
        <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold">MOTION REEL</span>
        <h3 className="text-base font-bold leading-snug">${safeTitle}</h3>
        <div className="flex items-center gap-4 text-xs opacity-90">
          <span className="inline-flex items-center gap-1"><Heart className="w-3.5 h-3.5 fill-current" /> 1.8k</span>
          <span className="inline-flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> 92</span>
          <Share2 className="w-3.5 h-3.5 ml-auto" />
        </div>
      </div>`,
      };
    case "title":
      return {
        icons: [],
        jsx: `<div className="rounded-3xl bg-slate-950 text-white p-7 space-y-2 max-w-md ${cls}">
        <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-teal-400">Motion Sequence #${spec.number}</p>
        <h2 className="text-2xl font-bold tracking-tight">${safeTitle}</h2>
        <div className="h-1 w-24 rounded-full bg-gradient-to-r from-teal-400 to-rose-500" />
      </div>`,
      };
    case "ad":
      return {
        icons: ["ArrowRight", "Zap"],
        jsx: `<div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-md flex flex-wrap items-center justify-between gap-4 max-w-md ${cls}">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10px] font-bold">
            <Zap className="w-3 h-3" /> FEATURED MOTION
          </span>
          <h3 className="text-base font-bold text-slate-900">${safeTitle}</h3>
        </div>
        <button type="button" className="inline-flex items-center gap-1.5 rounded-full bg-[#0D343E] text-white px-4 py-2 text-xs font-semibold">
          Launch <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>`,
      };
    case "branding":
      return {
        icons: [],
        jsx: `<div className="rounded-3xl bg-[#EFECE6] border border-slate-300 p-5 flex items-center justify-between gap-5 max-w-sm ${cls}">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-[#6F0D10]">${safeTitle}</p>
          <p className="text-2xl font-extrabold text-[#141414]">Aa Bb</p>
        </div>
        <div className="flex gap-1.5">
          <span className="w-7 h-12 rounded-lg bg-[#0D343E]" />
          <span className="w-7 h-12 rounded-lg bg-[#6F0D10]" />
          <span className="w-7 h-12 rounded-lg bg-[#141414]" />
        </div>
      </div>`,
      };
    case "hero":
      return {
        icons: ["ArrowRight"],
        jsx: `<div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-md max-w-md ${cls}">
        <div className="px-5 py-2.5 border-b border-slate-100 flex justify-between text-xs font-semibold">
          <span>Buildora</span>
          <span className="text-slate-400">Templates · Docs</span>
        </div>
        <div className="p-6 text-center space-y-3">
          <h2 className="text-xl font-bold text-slate-900">${safeTitle}</h2>
          <div className="h-16 rounded-2xl bg-gradient-to-br from-[#0D343E] to-[#3C8C99]" />
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 text-white px-4 py-1.5 text-xs font-semibold">
            Explore <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>`,
      };
    case "toast":
      return {
        icons: ["CheckCircle2"],
        jsx: `<div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 shadow-sm flex items-center gap-2.5 max-w-xs ${cls}">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 truncate">${safeTitle}</p>
          <p className="text-[11px] text-slate-500">Ready to ship in React &amp; Tailwind</p>
        </div>
      </div>`,
      };
    case "chart":
      return {
        icons: ["TrendingUp"],
        jsx: `<div className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3 max-w-sm shadow-sm ${cls}">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] text-slate-500">${safeTitle}</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">$84,290</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-0.5 text-xs font-semibold">
            <TrendingUp className="w-3 h-3" /> +24%
          </span>
        </div>
        <div className="flex items-end gap-2 h-16">
          {[36, 62, 48, 86, 70, 100].map((h, i) => (
            <span key={i} style={{ height: \`\${h}%\` }} className="flex-1 rounded-t-md bg-gradient-to-t from-[#0D343E] to-[#3C8C99]" />
          ))}
        </div>
      </div>`,
      };
    case "icons":
      return {
        icons: ["Bell", "Heart", "RefreshCw", "Star"],
        jsx: `<div className="grid grid-cols-4 gap-3 max-w-xs">
        <div className="h-11 w-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-[#0D343E] ${cls}"><Star className="w-4 h-4" /></div>
        <div className="h-11 w-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 ${cls}"><RefreshCw className="w-4 h-4" /></div>
        <div className="h-11 w-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-rose-600 ${cls}"><Heart className="w-4 h-4 fill-current" /></div>
        <div className="h-11 w-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-amber-600 ${cls}"><Bell className="w-4 h-4" /></div>
      </div>`,
      };
    case "button":
      return {
        icons: ["ArrowRight"],
        jsx: `<button
        type="button"
        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#0D343E] bg-[length:220%_auto] text-white px-6 py-3 text-sm font-semibold shadow-md ${cls}"
      >
        <span>${safeTitle}</span>
        <ArrowRight className="w-4 h-4" />
      </button>`,
      };
    case "text":
      return {
        icons: [],
        jsx: `<div className="space-y-1.5 text-center p-4">
        <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:220%_auto] bg-clip-text text-transparent ${cls}">
          ${safeTitle}
        </h2>
        <p className="text-xs text-slate-500">Kinetic CSS typography template</p>
      </div>`,
      };
    case "loader":
      return {
        icons: ["Loader2"],
        jsx: `<div className="rounded-2xl bg-white border border-slate-200 px-5 py-4 inline-flex items-center gap-3 shadow-sm">
        <span className="w-8 h-8 rounded-full border-2 border-[#0D343E]/20 border-t-[#0D343E] inline-flex items-center justify-center ${cls}">
          <Loader2 className="w-4 h-4 text-[#0D343E]" />
        </span>
        <div>
          <p className="text-xs font-semibold text-slate-900">${safeTitle}</p>
          <p className="text-[10px] text-slate-500">Loading feedback preset</p>
        </div>
      </div>`,
      };
    case "background":
      return {
        icons: [],
        jsx: `<div className="relative h-36 rounded-3xl overflow-hidden bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:260%_260%] flex items-center justify-center text-white px-6 ${cls}">
        <p className="text-sm font-bold tracking-wide">${safeTitle}</p>
      </div>`,
      };
    case "showreel":
      return {
        icons: ["Sparkles"],
        jsx: `<div className="rounded-3xl bg-slate-950 text-white py-6 overflow-hidden">
        <div className="flex w-max gap-3 whitespace-nowrap ${cls}">
          {["HERO", "CHARTS", "3D CARDS", "BUTTONS", "LOGOS", "HERO", "CHARTS", "3D CARDS"].map((tag, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-4 py-1.5 text-xs font-bold">
              <Sparkles className="w-3 h-3 text-teal-400" />
              {tag}
            </span>
          ))}
        </div>
      </div>`,
      };
    case "form":
      return {
        icons: ["CheckCircle2"],
        jsx: `<div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5 max-w-xs shadow-sm ${cls}">
        <label className="block text-[11px] font-semibold text-slate-700">${safeTitle}</label>
        <input type="text" placeholder="Enter your email..." className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
        <div className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5" /> Interactive state ready
        </div>
      </div>`,
      };
    case "modal":
      return {
        icons: ["Bell"],
        jsx: `<div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xl max-w-xs space-y-2 ${cls}">
        <div className="flex items-center gap-2 text-[#0D343E]">
          <Bell className="w-4 h-4" />
          <p className="text-xs font-bold">${safeTitle}</p>
        </div>
        <p className="text-[11px] text-slate-600">Smooth overlay reveal with accessible focus rings.</p>
      </div>`,
      };
    case "nav":
      return {
        icons: ["Menu"],
        jsx: `<nav className="rounded-2xl bg-white border border-slate-200 px-4 py-2.5 shadow-sm flex items-center justify-between gap-4 max-w-sm ${cls}">
        <span className="text-xs font-bold text-[#0D343E]">${safeTitle}</span>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span>Home</span>
          <span>Templates</span>
          <Menu className="w-4 h-4 text-slate-900" />
        </div>
      </nav>`,
      };
    case "image":
      return {
        icons: ["Image"],
        jsx: `<div className="w-56 h-32 rounded-3xl overflow-hidden bg-gradient-to-br from-[#0D343E] via-[#1C5B6A] to-[#6F0D10] p-4 flex items-end justify-between text-white shadow-md ${cls}">
        <span className="text-xs font-bold">${safeTitle}</span>
        <Image className="w-5 h-5 opacity-80" />
      </div>`,
      };
    case "card":
    default:
      return {
        icons: ["Sparkles", "ArrowRight"],
        jsx: `<article className="rounded-3xl bg-white border border-slate-200 p-5 shadow-md space-y-2 max-w-xs ${cls}">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0D343E]/10 text-[#0D343E] px-2.5 py-0.5 text-[10px] font-semibold">
          <Sparkles className="w-3 h-3" /> ${spec.category}
        </div>
        <h3 className="text-sm font-bold text-slate-900">${safeTitle}</h3>
        <p className="text-xs text-slate-600 leading-relaxed">${spec.description.replace(/["<>]/g, "")}</p>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D343E]">
          Preview <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </article>`,
      };
  }
}

export const MOTION_TEMPLATE_CATEGORIES: MotionTemplateCategory[] = [
  "All",
  "Fade Animations",
  "Slide Animations",
  "Zoom Animations",
  "Bounce Animations",
  "Rotation Animations",
  "Flip Animations",
  "Text Animations",
  "Button Animations",
  "Navigation Animations",
  "Page Transition Animations",
  "Card Animations",
  "Loading Animations",
  "Background Animations",
  "3D Animations",
  "Hover Animations",
  "Scroll Animations",
  "Image Animations",
  "Icon Animations",
  "Form Animations",
  "Modal & Popup Animations",
  "Creative & Experimental Animations",
  "Micro-Interactions",
  "Dashboard Animations",
  "Advanced Motion Effects",
  "Special Website Effects",
];

export const MOTION_TEMPLATES: MotionTemplateItem[] = (() => {
  const seen = new Set<string>();
  return ANIMATION_SPECS.map((spec, idx) => {
    const uploaded = UPLOADED_BUILDORA_ANIMATIONS[idx] ?? {
      name: toSlug(spec.name),
      category: "fade",
      className: `bld-${toSlug(spec.name)}`,
    };
    const baseKey = spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const suffix = seen.has(baseKey) ? String(spec.number) : "";
    seen.add(baseKey);

    const baseName = `${toPascalCase(spec.name)}${suffix}`;
    const exportName = `${baseName}Template`;
    const slug = toSlug(spec.name);
    const previewKind = resolvePreviewKind(spec);
    const candidateSiteIds = CATEGORY_SITE_MAP[spec.category] ?? ["jitter"];
    const pickedSiteId = candidateSiteIds[spec.number % candidateSiteIds.length];
    const site = SITE_BY_ID.get(pickedSiteId) ?? INSPIRATION_SITES[0];

    const built = buildTemplateMarkup(spec, uploaded.className, previewKind);
    const iconImport =
      built.icons.length > 0
        ? `import { ${built.icons.join(", ")} } from "lucide-react";\n`
        : "";
    const exampleIcons = Array.from(new Set(["RefreshCw", ...built.icons]));

    const code = `import React from "react";
${iconImport}import "./buildora-animations.css";

// Inspiration reference: ${site.name} (${site.url})
export function ${exportName}() {
  return (
    <div className="flex items-center justify-center p-4">
      ${built.jsx}
    </div>
  );
}
export default ${exportName};`;

    const exampleCode = `import React, { useRef } from "react";
import { ${exampleIcons.join(", ")} } from "lucide-react";
import { applyAnimation } from "./buildora-animations.js";

export function ${baseName}TemplateExample() {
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
      <div ref={targetRef} className="${uploaded.className}">
        ${built.jsx.replace(new RegExp(` ?${uploaded.className}`, "g"), "")}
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
export default ${baseName}TemplateExample;`;

    return {
      id: `tpl-${String(spec.number).padStart(3, "0")}-${slug}`,
      number: spec.number,
      name: spec.name,
      category: spec.category,
      description: spec.description,
      durationMs: spec.durationMs,
      easing: spec.easing,
      bldName: uploaded.name,
      bldClassName: uploaded.className,
      bldClasses: [uploaded.className],
      exportName,
      fileName: `src/components/motion/${exportName}.tsx`,
      previewKind,
      referenceSite: site.name,
      referenceSiteId: site.id,
      referenceUrl: site.url,
      tags: [`.${uploaded.className}`, `${spec.durationMs}ms`, site.name],
      code,
      exampleCode,
    };
  });
})();
