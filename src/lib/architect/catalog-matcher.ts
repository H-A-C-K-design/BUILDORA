import fs from "node:fs";
import path from "node:path";
import { COMPONENT_CATALOG } from "../editor/component-catalog.ts";
import { ANIMATION_CATALOG } from "../editor/animation-catalog.ts";
import { MOTION_TEMPLATES } from "../editor/motion-templates.ts";
import type { CatalogAssetRef, ProjectCategory } from "./types.ts";

const CATEGORY_KEYWORDS: Record<ProjectCategory, string[]> = {
  "Business website": [
    "navbar", "sticky header", "footer", "hero", "faq", "accordion", "button",
    "scroll reveal", "fade in up", "testimonial", "cta",
  ],
  Portfolio: [
    "transparent navigation", "minimal header", "minimal footer", "carousel",
    "text mask", "image mask", "scroll reveal", "logo", "video title",
  ],
  "E-commerce": [
    "search bar", "mega menu", "dropdown", "drawer", "breadcrumb", "pagination",
    "carousel", "slider", "primary button", "toast", "product launch",
  ],
  "SaaS application": [
    "sticky navigation", "pricing", "tabs", "command palette", "modal",
    "notification center", "theme switcher", "dashboard header", "chart", "button shine",
  ],
  "Admin dashboard": [
    "collapsible sidebar", "dashboard header", "breadcrumb", "command palette",
    "notification center", "activity panel", "user profile menu", "settings panel",
    "chart bar grow", "stat card",
  ],
  "Education platform": [
    "sidebar", "progress navigation", "step navigation", "accordion", "tabs",
    "breadcrumb", "search", "timeline", "quiz", "progress bar",
  ],
  "Social platform": [
    "bottom navigation", "floating action button", "notification center", "modal",
    "search bar", "drawer", "heart beat", "social reel", "like button",
  ],
  "Management system": [
    "collapsible sidebar", "dashboard menu", "breadcrumb", "filtered search",
    "modal", "drawer", "table row stagger", "status indicator", "settings panel",
  ],
  "Productivity application": [
    "command palette", "collapsible sidebar", "tabs", "toast", "drag",
    "undo", "keyboard navigation", "progress bar", "checkbox",
  ],
  "Custom web application": [
    "navbar", "sidebar", "search bar", "modal", "tabs", "footer", "fade in up",
    "scroll reveal", "button hover",
  ],
};

function tokenize(input: string): string[] {
  return Array.from(
    new Set(
      input
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 2)
    )
  );
}

function scoreTextMatch(haystack: string, tokens: string[], bonusPhrases: string[]): number {
  const lower = haystack.toLowerCase();
  let score = 0;
  for (const phrase of bonusPhrases) {
    if (lower.includes(phrase)) score += 6;
  }
  for (const tok of tokens) {
    if (lower.includes(tok)) score += 2;
  }
  return score;
}

export function matchBuildoraCatalogForPrompt(opts: {
  prompt: string;
  category: ProjectCategory;
  maxComponents?: number;
  maxAnimations?: number;
  maxTemplates?: number;
}): {
  components: CatalogAssetRef[];
  animations: CatalogAssetRef[];
  templates: CatalogAssetRef[];
} {
  const maxComponents = opts.maxComponents ?? 5;
  const maxAnimations = opts.maxAnimations ?? 5;
  const maxTemplates = opts.maxTemplates ?? 2;
  const tokens = tokenize(opts.prompt);
  const bonus = CATEGORY_KEYWORDS[opts.category] ?? [];

  const scoredComponents = COMPONENT_CATALOG.map((item) => {
    const hay = `${item.name} ${item.category} ${item.description} ${item.tags.join(" ")}`;
    const score = scoreTextMatch(hay, tokens, bonus);
    return { item, score };
  })
    .sort((a, b) => b.score - a.score || a.item.number - b.item.number)
    .slice(0, maxComponents)
    .map<CatalogAssetRef>(({ item, score }) => ({
      kind: "component",
      id: item.id,
      name: item.name,
      category: item.category,
      fileName: item.fileName,
      exportName: item.exportName,
      reason:
        score >= 6
          ? `Directly matches your ${opts.category.toLowerCase()} requirements.`
          : `Recommended reusable ${item.category.toLowerCase()} block.`,
    }));

  const scoredAnimations = ANIMATION_CATALOG.map((item) => {
    const hay = `${item.name} ${item.category} ${item.bldClassName} ${item.description}`;
    const score = scoreTextMatch(hay, tokens, bonus);
    return { item, score };
  })
    .sort((a, b) => b.score - a.score || a.item.number - b.item.number)
    .slice(0, maxAnimations)
    .map<CatalogAssetRef>(({ item, score }) => ({
      kind: "animation",
      id: item.id,
      name: item.name,
      category: item.category,
      fileName: item.fileName,
      exportName: item.exportName,
      bldClassName: item.bldClassName,
      reason:
        score >= 6
          ? `Adds .${item.bldClassName} motion tuned for this prompt.`
          : `Polishes entrances & micro-interactions via .${item.bldClassName}.`,
    }));

  const scoredTemplates = MOTION_TEMPLATES.map((item) => {
    const hay = `${item.name} ${item.category} ${item.description} ${item.bldClasses.join(" ")}`;
    const score = scoreTextMatch(hay, tokens, bonus);
    return { item, score };
  })
    .sort((a, b) => b.score - a.score || a.item.number - b.item.number)
    .slice(0, maxTemplates)
    .map<CatalogAssetRef>(({ item }) => ({
      kind: "template",
      id: item.id,
      name: item.name,
      category: item.category,
      fileName: item.fileName,
      exportName: item.exportName,
      bldClasses: item.bldClasses,
      reason: `Pre-composed ${item.category.toLowerCase()} motion showcase using Buildora .bld-* CSS.`,
    }));

  return {
    components: scoredComponents,
    animations: scoredAnimations,
    templates: scoredTemplates,
  };
}

export interface MaterializedCatalogFile {
  path: string;
  language: "typescript" | "css";
  content: string;
  exportName?: string;
  assetRef?: CatalogAssetRef;
}

/**
 * Resolves exact catalog source files (UI components, motion templates, animations,
 * and shared buildora-animations.css) ready to write into a project workspace so
 * generated src/App.tsx genuinely imports and renders them inside esbuild preview.
 */
export function resolveCatalogFilesToMaterialize(opts: {
  selectedIds?: string[];
  components?: CatalogAssetRef[];
  animations?: CatalogAssetRef[];
  templates?: CatalogAssetRef[];
}): MaterializedCatalogFile[] {
  const idSet = new Set<string>(opts.selectedIds ?? []);
  for (const ref of opts.components ?? []) idSet.add(ref.id);
  for (const ref of opts.animations ?? []) idSet.add(ref.id);
  for (const ref of opts.templates ?? []) idSet.add(ref.id);

  if (idSet.size === 0) return [];

  const out: MaterializedCatalogFile[] = [];
  const addedPaths = new Set<string>();
  let needsAnimationCss = false;

  for (const comp of COMPONENT_CATALOG) {
    if (!idSet.has(comp.id)) continue;
    if (addedPaths.has(comp.fileName)) continue;
    addedPaths.add(comp.fileName);
    out.push({
      path: comp.fileName,
      language: "typescript",
      content: comp.code,
      exportName: comp.exportName,
      assetRef: {
        kind: "component",
        id: comp.id,
        name: comp.name,
        category: comp.category,
        fileName: comp.fileName,
        exportName: comp.exportName,
        reason: `Imported from Buildora Components Library (#${comp.number}).`,
      },
    });
  }

  for (const anim of ANIMATION_CATALOG) {
    if (!idSet.has(anim.id)) continue;
    needsAnimationCss = true;
    if (addedPaths.has(anim.fileName)) continue;
    addedPaths.add(anim.fileName);
    const patchedCode = anim.code.replace(
      /import\s+["']\.\/buildora-animations\.css["'];?/g,
      'import "../../styles/buildora-animations.css";'
    );
    out.push({
      path: anim.fileName,
      language: "typescript",
      content: patchedCode,
      exportName: anim.exportName,
      assetRef: {
        kind: "animation",
        id: anim.id,
        name: anim.name,
        category: anim.category,
        fileName: anim.fileName,
        exportName: anim.exportName,
        bldClassName: anim.bldClassName,
        reason: `Imported from Buildora 500 Animation Library (.${anim.bldClassName}).`,
      },
    });
  }

  for (const tpl of MOTION_TEMPLATES) {
    if (!idSet.has(tpl.id)) continue;
    needsAnimationCss = true;
    if (addedPaths.has(tpl.fileName)) continue;
    addedPaths.add(tpl.fileName);
    const patchedCode = tpl.code.replace(
      /import\s+["']\.\/buildora-animations\.css["'];?/g,
      'import "../../styles/buildora-animations.css";'
    );
    out.push({
      path: tpl.fileName,
      language: "typescript",
      content: patchedCode,
      exportName: tpl.exportName,
      assetRef: {
        kind: "template",
        id: tpl.id,
        name: tpl.name,
        category: tpl.category,
        fileName: tpl.fileName,
        exportName: tpl.exportName,
        bldClasses: tpl.bldClasses,
        reason: `Imported from Buildora Motion Templates (${tpl.category}).`,
      },
    });
  }

  if (needsAnimationCss) {
    const cssPath = path.resolve("src/lib/editor/animations/buildora-animations.css");
    if (fs.existsSync(cssPath)) {
      const cssContent = fs.readFileSync(cssPath, "utf8");
      out.unshift({
        path: "src/styles/buildora-animations.css",
        language: "css",
        content: cssContent,
      });
    }
  }

  return out;
}

export function lookupCatalogAssetById(id: string): CatalogAssetRef | null {
  const comp = COMPONENT_CATALOG.find((c) => c.id === id);
  if (comp) {
    return {
      kind: "component",
      id: comp.id,
      name: comp.name,
      category: comp.category,
      fileName: comp.fileName,
      exportName: comp.exportName,
      reason: `Selected Buildora UI Component (#${comp.number}).`,
    };
  }
  const anim = ANIMATION_CATALOG.find((a) => a.id === id);
  if (anim) {
    return {
      kind: "animation",
      id: anim.id,
      name: anim.name,
      category: anim.category,
      fileName: anim.fileName,
      exportName: anim.exportName,
      bldClassName: anim.bldClassName,
      reason: `Selected Buildora Animation (.${anim.bldClassName}).`,
    };
  }
  const tpl = MOTION_TEMPLATES.find((t) => t.id === id);
  if (tpl) {
    return {
      kind: "template",
      id: tpl.id,
      name: tpl.name,
      category: tpl.category,
      fileName: tpl.fileName,
      exportName: tpl.exportName,
      bldClasses: tpl.bldClasses,
      reason: `Selected Buildora Motion Template (${tpl.category}).`,
    };
  }
  return null;
}

export function searchBuildoraCatalog(query: string, limit = 18): CatalogAssetRef[] {
  const q = query.trim().toLowerCase().replace(/^#/, "");
  const out: CatalogAssetRef[] = [];

  for (const c of COMPONENT_CATALOG) {
    if (
      !q ||
      String(c.number) === q ||
      c.name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.tags.some((t) => t.toLowerCase().includes(q))
    ) {
      out.push({
        kind: "component",
        id: c.id,
        name: c.name,
        category: c.category,
        fileName: c.fileName,
        exportName: c.exportName,
        reason: c.description,
      });
      if (out.length >= limit) return out;
    }
  }

  for (const t of MOTION_TEMPLATES) {
    if (
      !q ||
      String(t.number) === q ||
      t.name.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    ) {
      out.push({
        kind: "template",
        id: t.id,
        name: t.name,
        category: t.category,
        fileName: t.fileName,
        exportName: t.exportName,
        bldClasses: t.bldClasses,
        reason: t.description,
      });
      if (out.length >= limit) return out;
    }
  }

  for (const a of ANIMATION_CATALOG) {
    if (
      !q ||
      String(a.number) === q ||
      a.name.toLowerCase().includes(q) ||
      a.bldClassName.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q)
    ) {
      out.push({
        kind: "animation",
        id: a.id,
        name: a.name,
        category: a.category,
        fileName: a.fileName,
        exportName: a.exportName,
        bldClassName: a.bldClassName,
        reason: a.description,
      });
      if (out.length >= limit) return out;
    }
  }

  return out;
}

export function buildCatalogImportContext(assets: MaterializedCatalogFile[]): string {
  const components = assets.filter((a) => a.path.endsWith(".tsx") && a.assetRef);
  const hasCss = assets.some((a) => a.path === "src/styles/buildora-animations.css");
  if (components.length === 0 && !hasCss) return "";

  const lines: string[] = [
    "BUILDORA LIBRARY COMPONENTS ALREADY IMPORTED INTO THIS PROJECT WORKSPACE:",
    "You MUST genuinely import and use these real pre-materialized Buildora files inside `src/App.tsx` (or relevant view components) instead of reinventing stubs:",
  ];
  if (hasCss) {
    lines.push(`- \`src/styles/buildora-animations.css\` -> import \`./styles/buildora-animations.css\` in \`src/App.tsx\` to activate all \`.bld-*\` keyframes.`);
  }
  for (const file of components) {
    const ref = file.assetRef!;
    const relImport = `./${file.path.replace(/^src\//, "").replace(/\.tsx$/, "")}`;
    if (ref.kind === "animation" && ref.bldClassName) {
      lines.push(
        `- **${ref.name}** (${ref.category}) -> \`import { ${ref.exportName} } from "${relImport}";\` (also exposes CSS class \`.${ref.bldClassName}\`)`
      );
    } else if (ref.kind === "template") {
      lines.push(
        `- **${ref.name}** (Motion Template · ${ref.category}) -> \`import { ${ref.exportName} } from "${relImport}";\` (uses ${(ref.bldClasses ?? []).map((c) => `.${c}`).join(", ")})`
      );
    } else {
      lines.push(
        `- **${ref.name}** (${ref.category}) -> \`import { ${ref.exportName} } from "${relImport}";\``
      );
    }
  }
  lines.push(
    "Keep every imported file intact unless customization is explicitly requested, and integrate their props/placement seamlessly with the site theme."
  );
  return lines.join("\n");
}
