import fs from "node:fs";
import path from "node:path";
import { MOTION_TEMPLATES } from "../editor/motion-templates.ts";
import { MOTION_PACK_ITEMS, type MotionPackItem } from "../editor/motion-packs.ts";
import type { CatalogAssetRef, ProjectCategory } from "./types.ts";

const CATEGORY_KEYWORDS: Record<ProjectCategory, string[]> = {
  "Business website": ["hero", "fade in up", "scroll reveal", "button", "slide in"],
  Portfolio: ["text mask", "image mask", "logo", "scroll reveal", "carousel", "fade"],
  "E-commerce": ["card", "zoom", "drawer", "toast", "button shine", "image"],
  "SaaS application": ["dashboard", "chart", "button shine", "hero", "toast", "marquee"],
  "Admin dashboard": ["dashboard", "chart bar grow", "stat card", "number counter", "live status"],
  "Education platform": ["progress bar", "card", "step", "scroll", "timeline"],
  "Social platform": ["like button", "heart beat", "notification", "drawer", "bounce"],
  "Management system": ["table row stagger", "dashboard", "live status", "modal", "toast"],
  "Productivity application": ["checkbox", "toggle", "toast", "progress bar", "spring"],
  "Custom web application": ["fade in up", "scroll reveal", "button hover", "card", "modal"],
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

function toPackAssetRef(item: MotionPackItem, reason: string): CatalogAssetRef {
  return {
    kind: "component",
    id: item.id,
    name: item.name,
    category: `${item.packName} · ${item.category}`,
    fileName: item.fileName,
    exportName: item.exportName,
    bldClassName: item.pack,
    bldClasses: item.tags,
    reason,
  };
}

function toAssetRef(item: (typeof MOTION_TEMPLATES)[number], reason: string): CatalogAssetRef {
  return {
    kind: "template",
    id: item.id,
    name: item.name,
    category: item.category,
    fileName: item.fileName,
    exportName: item.exportName,
    bldClassName: item.bldClassName,
    bldClasses: item.bldClasses,
    reason,
  };
}

/**
 * Matches relevant presets exclusively from Buildora's 500 Motion Templates library
 * (each powered by real .bld-* keyframes and linked to verified inspiration sites).
 */
export function matchBuildoraCatalogForPrompt(opts: {
  prompt: string;
  category: ProjectCategory;
  maxTemplates?: number;
}): {
  components: CatalogAssetRef[];
  animations: CatalogAssetRef[];
  templates: CatalogAssetRef[];
} {
  const maxTemplates = opts.maxTemplates ?? 6;
  const tokens = tokenize(opts.prompt);
  const bonus = CATEGORY_KEYWORDS[opts.category] ?? [];

  const matched = MOTION_TEMPLATES.map((item) => {
    const hay = `${item.name} ${item.category} ${item.bldClassName} ${item.referenceSite} ${item.description}`.toLowerCase();
    let score = 0;
    for (const phrase of bonus) {
      if (hay.includes(phrase)) score += 6;
    }
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 2;
    }
    return { item, score };
  })
    .sort((a, b) => b.score - a.score || a.item.number - b.item.number)
    .slice(0, maxTemplates)
    .map(({ item, score }) =>
      toAssetRef(
        item,
        score >= 6
          ? `Matched ${item.referenceSite}-inspired motion template (.${item.bldClassName}) for ${opts.category}.`
          : `Adds polished .${item.bldClassName} motion (${item.referenceSite}).`
      )
    );

  const matchedPacks = MOTION_PACK_ITEMS.map((item) => {
    const hay = `${item.name} ${item.packName} ${item.category} ${item.description} ${item.tags.join(" ")}`.toLowerCase();
    let score = 0;
    for (const phrase of bonus) {
      if (hay.includes(phrase)) score += 5;
    }
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 2;
    }
    return { item, score };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ item }) =>
      toPackAssetRef(item, `${item.packName}-style interactive component (${item.exportName}).`)
    );

  return {
    components: matchedPacks,
    animations: [],
    templates: matched,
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
 * Resolves selected Motion Template TSX files plus shared src/styles/buildora-animations.css
 * ready to write into the user's project workspace for real esbuild imports.
 */
export function resolveCatalogFilesToMaterialize(opts: {
  selectedIds?: string[];
  components?: CatalogAssetRef[];
  animations?: CatalogAssetRef[];
  templates?: CatalogAssetRef[];
}): MaterializedCatalogFile[] {
  const idSet = new Set<string>(opts.selectedIds ?? []);
  for (const ref of opts.templates ?? []) idSet.add(ref.id);
  for (const ref of opts.components ?? []) idSet.add(ref.id);
  if (idSet.size === 0) return [];

  const out: MaterializedCatalogFile[] = [];
  const addedPaths = new Set<string>();
  let needsAnimationCss = false;
  let needsMotionPacksCss = false;

  for (const packItem of MOTION_PACK_ITEMS) {
    if (!idSet.has(packItem.id)) continue;
    if (packItem.code.includes("motion-packs.css")) {
      needsMotionPacksCss = true;
    }
    if (addedPaths.has(packItem.fileName)) continue;
    addedPaths.add(packItem.fileName);
    out.push({
      path: packItem.fileName,
      language: "typescript",
      content: packItem.code,
      exportName: packItem.exportName,
      assetRef: toPackAssetRef(
        packItem,
        `Imported ${packItem.packName}-style component (${packItem.exportName}).`
      ),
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
      assetRef: toAssetRef(
        tpl,
        `Imported Motion Template #${tpl.number} (.${tpl.bldClassName} · ${tpl.referenceSite}).`
      ),
    });
  }

  if (needsMotionPacksCss) {
    const mpCssPath = path.resolve("src/styles/motion-packs.css");
    if (fs.existsSync(mpCssPath)) {
      out.unshift({
        path: "src/styles/motion-packs.css",
        language: "css",
        content: fs.readFileSync(mpCssPath, "utf8"),
      });
    }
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
  const packItem = MOTION_PACK_ITEMS.find((p) => p.id === id);
  if (packItem) {
    return toPackAssetRef(packItem, `${packItem.packName}-style (${packItem.category}).`);
  }
  const tpl = MOTION_TEMPLATES.find((t) => t.id === id);
  if (!tpl) return null;
  return toAssetRef(tpl, `Motion Template #${tpl.number} (${tpl.referenceSite}).`);
}

export function searchBuildoraCatalog(query: string, limit = 24): CatalogAssetRef[] {
  const q = query.trim().toLowerCase().replace(/^#/, "");
  const out: CatalogAssetRef[] = [];

  for (const p of MOTION_PACK_ITEMS) {
    if (
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.packName.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.exportName.toLowerCase().includes(q) ||
      p.tags.some((t) => t.includes(q))
    ) {
      out.push(toPackAssetRef(p, `${p.packName} · ${p.category} · ${p.exportName}`));
      if (out.length >= limit) return out;
    }
  }

  for (const t of MOTION_TEMPLATES) {
    if (
      !q ||
      String(t.number) === q ||
      t.name.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.bldClassName.toLowerCase().includes(q) ||
      t.referenceSite.toLowerCase().includes(q)
    ) {
      out.push(toAssetRef(t, `${t.category} · .${t.bldClassName} · ${t.referenceSite}`));
      if (out.length >= limit) return out;
    }
  }

  return out;
}

export function buildCatalogImportContext(assets: MaterializedCatalogFile[]): string {
  const templates = assets.filter((a) => a.path.endsWith(".tsx") && a.assetRef);
  const hasCss = assets.some((a) => a.path === "src/styles/buildora-animations.css");
  const hasMotionPackCss = assets.some((a) => a.path === "src/styles/motion-packs.css");
  if (templates.length === 0 && !hasCss && !hasMotionPackCss) return "";

  const lines: string[] = [
    "BUILDORA MOTION PACKS (REACT BITS / MAGIC UI / ANIMATE UI) & TEMPLATES ALREADY IMPORTED INTO THIS PROJECT:",
    "You MUST genuinely import and use these pre-materialized interactive components and keyframes inside `src/App.tsx` (or relevant section components):",
  ];
  if (hasMotionPackCss) {
    lines.push(
      `- \`src/styles/motion-packs.css\` -> import \`./styles/motion-packs.css\` in \`src/App.tsx\` to enable all Motion Pack animations.`
    );
  }
  if (hasCss) {
    lines.push(
      `- \`src/styles/buildora-animations.css\` -> import \`./styles/buildora-animations.css\` in \`src/App.tsx\` to enable all 500 \`.bld-*\` animation keyframes.`
    );
  }
  for (const file of templates) {
    const ref = file.assetRef!;
    const relImport = `./${file.path.replace(/^src\//, "").replace(/\.tsx$/, "")}`;
    lines.push(
      `- **${ref.name}** (${ref.category}) -> \`import { ${ref.exportName} } from "${relImport}";\``
    );
  }
  lines.push("Preserve every imported motion component file unless customization is explicitly requested.");
  return lines.join("\n");
}
