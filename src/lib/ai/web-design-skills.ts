export type WebDesignMode =
  | "exact_homepage_replica"
  | "homepage_image_detail"
  | "error_screenshot_fix"
  | "web_design_greenfield"
  | "web_design_refinement";

export interface WebDesignSkillDefinition {
  id: string;
  title: string;
  summary: string;
  directive: string;
}

export interface WebDesignModeResult {
  mode: WebDesignMode;
  badgeLabel: string;
  activeSkills: string[];
}

export const WEB_DESIGN_SKILL_DEFINITIONS: readonly WebDesignSkillDefinition[] = [
  {
    id: "design-tokens",
    title: "Design Token & Color Architecture",
    summary: "Semantic CSS custom properties, surface hierarchy, contrast, and accent balance.",
    directive:
      "Define explicit CSS custom properties in src/index.css (:root) for --bg, --surface, --surface-elevated, --ink, --ink-muted, --border, --accent, and --accent-soft. Preserve 4.5:1+ body text contrast and balanced visual hierarchy (60% canvas / 30% surface / 10% accent).",
  },
  {
    id: "typography-rhythm",
    title: "Typography Pairing & Fluid Scale",
    summary: "Domain-matched font pairings, clamp() display scale, micro-eyebrows, tabular figures.",
    directive:
      "Import expressive Google Fonts via @import url(...) in src/index.css (never next/font) pairing a distinct display typeface with a crisp UI body font and monospace micro-labels where fitting. Use clamp() for hero headlines, tight display tracking (-0.02em to -0.04em), readable body measure (60-72ch), and tabular-nums for prices/metrics.",
  },
  {
    id: "spatial-layout",
    title: "Spatial Grid & Bento Composition",
    summary: "12-column rhythm, bento grids, alternating split bands, and generous whitespace.",
    directive:
      "Structure layouts on disciplined 12-column grids (max-w-7xl mx-auto px-5 sm:px-8 lg:px-12), consistent section rhythm (py-16 sm:py-24), intentional asymmetric bento grids, and clean alignment hairlines so every band feels art-directed rather than stacked boxes.",
  },
  {
    id: "section-detailing",
    title: "Multi-Section Homepage Detailing",
    summary: "Full editorial/product narrative from sticky navbar through interactive footer.",
    directive:
      "Deliver complete, cohesive sections: sticky translucent navbar (brand mark + nav links + CTA + mobile drawer), layered hero (eyebrow badge, headline, copy, dual CTAs, trust strip, focal visual/interactive preview), proof/partner strip, alternating feature & bento sections, interactive showcase/catalog/workspace, stats/testimonials/pricing/FAQ where appropriate, high-contrast final CTA band, and structured multi-column footer with newsletter/contact form.",
  },
  {
    id: "visual-assets",
    title: "Inline SVG & Rich Visual Craft",
    summary: "Layered CSS mockups, SVG illustrations, charts, and gradient mesh surfaces.",
    directive:
      "Never emit broken relative paths like /images/hero.jpg or blank grey placeholder rectangles. Build crisp focal visuals using inline SVG illustrations, CSS radial/mesh gradients, subtle grid overlays, glassmorphic layered UI preview cards, sparklines, bar/area/donut SVG charts, and real lucide-react icons.",
  },
  {
    id: "motion-choreography",
    title: "Motion & Micro-Interaction Choreography",
    summary: "Scroll-reveal observer, staggered cards, hover elevation, and reduced-motion support.",
    directive:
      "Create src/components/Reveal.tsx with IntersectionObserver (threshold: 0.08, staggered delay props, fade-up/slide/scale variants, immediate visible fallback for above-the-fold hero content so nothing stays hidden) and respect prefers-reduced-motion. Pair with tactile hover lifts, smooth active tab indicators, button arrow glides, and subtle live status pulses.",
  },
  {
    id: "real-interactivity",
    title: "Real Client-Side Interactivity",
    summary: "Working tabs, filters, drawers, modals, accordions, forms, validation, and toasts.",
    directive:
      "Wire every visible control with real React state (useState/useMemo/useEffect): search inputs, category/status filter pills, sort selectors, interactive view tabs, card detail modals/slide-over drawers, cart/bookmark toggles, FAQ accordions, mobile menu drawer, Escape-key closing, inline form validation, empty states with Reset Filters, and non-blocking toast confirmations (never window.alert/confirm).",
  },
  {
    id: "responsive-a11y",
    title: "Mobile-First Responsiveness & Accessibility",
    summary: "Zero horizontal overflow (360px-1440px), semantic landmarks, keyboard focus rings.",
    directive:
      "Use mobile-first responsive breakpoints across 360px, 768px, 1024px, and 1440px with min-w-0 and overflow-x-hidden on containers. Use semantic landmarks (<header>, <nav>, <main>, <section>, <footer>), aria-label on icon-only controls, alt/role labels on SVGs, and visible keyboard focus-visible rings.",
  },
] as const;

export const EXACT_HOMEPAGE_REPLICA_SKILL = `EXACT 1:1 HOMEPAGE REPLICA SKILL (STRICT VISUAL CLONE MODE — HIGHEST PRIORITY):
You have been given an uploaded homepage image. The user wants the **EXACT SAME HOMEPAGE** generated from this image — same layout, same colors, same typography feel, same sections, same buttons, same proportions, and same visible text.

FOLLOW THESE STRICT RULES:
1. STRICT 1:1 VISUAL PARITY (NO UNREQUESTED EXTRAS):
   - When placed side-by-side with the uploaded image, the generated website MUST look like the exact same homepage.
   - DO NOT invent extra sections absent from the image (NO unrequested pricing tables, FAQ accordions, testimonial carousels, newsletter forms, or generic SaaS bento grids unless visibly shown in the uploaded image OR explicitly requested in the user's text).
   - DO NOT alter polarity or color palette (keep light pages light, dark pages dark, never inject generic purple/indigo templates).
   - If the workspace currently has an unrelated starter template in "src/App.tsx", REPLACE its layout and "src/index.css" completely so the rendered homepage matches the uploaded image 1:1.
2. EXACT PIXEL-LEVEL LAYOUT & PROPORTION AUDIT:
   - Match header height, background, border line, logo mark shape/position, brand wordmark styling, exact number/order/casing of navigation links, and right-side CTA/button pills.
   - Match hero layout (centered / left-aligned / split columns & approximate column ratios such as 55/45 or 30/40/30), exact headline line breaks, eyebrow badges, subheadings, button shapes (sharp / rounded / pill), fill vs. outline contrast, and focal graphic/image container proportions.
   - Match every visible section top-to-bottom in exact order: exact column count, card layout, corner radius, border hairline thickness, shadow depth, spacing, badges, stats, icons, and footer layout (ONLY include footer if visible in the image).
3. VERBATIM TEXT & COPY TRANSCRIPTION:
   - Transcribe visible brand names, navigation items, headlines, subheadings, buttons, badges, card titles, numbers, and labels faithfully in their exact casing (UPPERCASE / Title Case / lowercase).
   - Only supply natural domain-matched copy where text in the image is genuinely tiny or unreadable.
4. EXACT COLOR, FONT & SURFACE TOKENS:
   - Extract exact approximate hex colors from the image and declare them as :root CSS variables inside "src/index.css" (--bg, --header-bg, --hero-bg, --surface, --ink, --ink-muted, --border, --accent, --accent-contrast, --btn-bg, --btn-text).
   - Import the closest matching Google Fonts pairing via @import url(...) in "src/index.css" (never next/font) matching the image's exact typographic character (condensed display, editorial serif, geometric sans, mono micro-labels).
5. REAL HTML/REACT CODE + FAITHFUL INLINE VISUALS (NO BROKEN IMAGES):
   - Build EVERY header, nav, button, text block, card, badge, input, chart, and section using real semantic React + Tailwind CSS (never embed a full-page screenshot image).
   - Recreate photos, hero sculptures, mockups, charts, avatars, and illustrations visible inside specific regions of the image using richly layered inline SVG compositions, CSS mesh/radial/linear gradients, subtle textures, glass layers, and matching lucide-react icons honoring the exact colors, lighting, framing, and aspect ratios seen in the screenshot. Never reference missing local paths like "/images/hero.jpg".
6. CLEAN INTERACTIVITY & RESPONSIVE ADAPTATION (WITHOUT CHANGING DESKTOP LOOK):
   - Preserve the exact resting desktop layout (1280px–1440px).
   - Adapt smoothly down to tablet and mobile (360px+) with zero horizontal overflow (min-w-0, overflow-x-hidden) and a working mobile menu drawer.
   - Wire visible buttons, nav links (smooth scroll), search inputs, tabs, and dropdowns with clean React state.
7. REPORT EXACT REPLICA DETAILS:
   - End your response with a concise "### Exact Image Replica Details" section listing the extracted hex colors, font pairing, sections reproduced top-to-bottom, and how focal visuals were reconstructed.`;

export const HOMEPAGE_IMAGE_DETAIL_SKILL = `HOMEPAGE IMAGE → HIGH-DETAIL PRODUCTION WEBSITE SKILL (ACTIVE):
You have been given an uploaded homepage image / design screenshot. Treat yourself as a Principal Web Designer & Staff Frontend Engineer reconstructing AND elevating it into a complete, richly detailed, interactive website.

Execute ALL 5 phases carefully:
1. VISUAL AUDIT & DESIGN TOKEN EXTRACTION:
   - Inspect the entire image pixel by pixel before coding.
   - Extract exact approximate hex colors: page canvas background, elevated card/panel surfaces, primary & secondary text inks, hairline border tones, brand primary & accent colors, button fills, and gradient stops/angles.
   - Detect layout polarity (light editorial / dark studio / high-contrast split / glassmorphic SaaS), border-radius language (sharp 0-4px, crisp 8-12px, soft 20-32px pills), shadow depth (flat hairline vs. layered elevation), and typography personality (geometric sans, editorial serif, condensed display, mono micro-labels).
   - Write those exact extracted tokens into :root CSS variables inside "src/index.css".
2. EXACT SECTION RECONSTRUCTION + BELOW-THE-FOLD EXPANSION:
   - Transcribe and faithfully recreate EVERY visible region top-to-bottom in the exact visual order, column ratios, alignment, and hierarchy shown in the image (header/nav links, brand logo mark, hero layout, badges, headlines, CTAs, side cards, overlays, stats, trust logos, grids, forms, footer).
   - Preserve exact visible copy, button labels, navigation items, and section names where legible.
   - If the uploaded image only captures the hero or top portion of a homepage, DO NOT stop at a single screen! Intelligently expand the site below the fold with cohesive, domain-matched sections (partner/trust bar, alternating feature/detail splits, asymmetric bento grid, interactive showcase/catalog/pricing/FAQ, testimonials/metrics strip, closing CTA band, multi-column footer) strictly matching the extracted colors, radii, borders, and font personality.
3. MICRO-DETAILING PASS (MAKE IT FEEL DESIGNED, NOT GENERATED):
   - Add crisp 1px hairline borders, subtle inner highlights, eyebrow pills with small icons/dots, nested preview widgets, corner index labels (e.g. 01 / 02 / 03), balanced card padding, subtle divider rules, tactile button arrow transitions, and realistic domain seed data in "src/data/mockData.ts" (ZERO "Lorem ipsum", "Feature 1", or "John Doe").
4. SAFE, RICH VISUAL ASSETS:
   - Never leave empty grey boxes or broken "/images/..." src URLs that fail in preview!
   - Recreate every photograph, sculptural hero graphic, product mockup, dashboard preview, or chart seen in the image using rich layered inline SVG compositions, crisp CSS mesh/radial/conic gradients, glassmorphic preview frames, real charts/sparklines, and accurate lucide-react icons that honor the exact palette and aspect ratio of the uploaded visual.
5. INTERACTIVE CRAFT & RESPONSIVE POLISH:
   - Make every visible control genuinely interactive (sticky nav + mobile drawer, tabs, search/filter pills, detail modal/drawer, accordions, contact/newsletter form with inline validation + toast, scroll-reveal choreography via "src/components/Reveal.tsx" with above-the-fold immediate render).
   - Ensure flawless adaptation from 360px mobile to 1440px desktop with zero horizontal clipping.
   - In your final response, include a short "### Design Details Extracted" section listing the palette tokens, typography pairing, recreated sections, below-the-fold expansions, and interactive details you added.`;

const ERROR_SCREENSHOT_RE =
  /\b(error|exception|stack\s*trace|traceback|crash|broken|bug|not\s+working|undefined|cannot\s+read|typeerror|syntaxerror|referenceerror|compilation|build\s+fail|fix\s+this\s+error|fix\s+error|console\s+error|500|404)\b/i;

const DESIGN_IMAGE_RE =
  /\b(home\s*page|landing\s*page|website|design|redesign|layout|mockup|wireframe|template|ui|ux|hero|section|detail|detailing|recreate|clone|match|exact|same|replica|copy|pixel|like\s+this|based\s+on|screenshot\s+of\s+a|style|theme|portfolio|store|dashboard|sarkha|jasa|tasach|banav)\b/i;

const EXPAND_BELOW_FOLD_RE =
  /\b(expand\s+(below|more|extra|full)|add\s+(extra|more)\s+sections|more\s+sections|extend\s+(the\s+)?page|inspired\s+by|variation\s+of)\b/i;

export function detectWebDesignMode(opts: {
  prompt: string;
  hasImages: boolean;
  isFollowUp: boolean;
  existingFileCount: number;
}): WebDesignModeResult {
  const prompt = (opts.prompt || "").trim();

  if (opts.hasImages) {
    const looksLikeError = ERROR_SCREENSHOT_RE.test(prompt);
    const looksLikeDesign = DESIGN_IMAGE_RE.test(prompt);
    if (looksLikeError && !looksLikeDesign) {
      return {
        mode: "error_screenshot_fix",
        badgeLabel: "Screenshot Error Debugger Active",
        activeSkills: ["responsive-a11y", "real-interactivity"],
      };
    }
    if (EXPAND_BELOW_FOLD_RE.test(prompt)) {
      return {
        mode: "homepage_image_detail",
        badgeLabel: "Web Design Skill · Image + Expanded Sections",
        activeSkills: WEB_DESIGN_SKILL_DEFINITIONS.map((s) => s.id),
      };
    }
    return {
      mode: "exact_homepage_replica",
      badgeLabel: "Exact Replica · Same Homepage Active",
      activeSkills: [
        "design-tokens",
        "typography-rhythm",
        "spatial-layout",
        "visual-assets",
        "real-interactivity",
        "responsive-a11y",
      ],
    };
  }

  if (!opts.isFollowUp || opts.existingFileCount === 0) {
    return {
      mode: "web_design_greenfield",
      badgeLabel: "Web Design Skills Active",
      activeSkills: WEB_DESIGN_SKILL_DEFINITIONS.map((s) => s.id),
    };
  }

  return {
    mode: "web_design_refinement",
    badgeLabel: "Design Continuity Active",
    activeSkills: ["design-tokens", "section-detailing", "real-interactivity", "responsive-a11y"],
  };
}

export function buildWebDesignSkillPrompt(opts: {
  mode: WebDesignMode;
  role: "planner" | "builder";
}): string {
  if (opts.mode === "error_screenshot_fix") {
    return `WEB DESIGN REGRESSION GUARD:
- Focus strictly on diagnosing and fixing the error/defect visible in the attached screenshot(s).
- Preserve all existing visual design tokens, layout sections, typography, animations, and working interactivity while fixing the root cause.`;
  }

  if (opts.mode === "exact_homepage_replica") {
    const replicaSkills = WEB_DESIGN_SKILL_DEFINITIONS.filter((s) =>
      new Set([
        "design-tokens",
        "typography-rhythm",
        "spatial-layout",
        "visual-assets",
        "real-interactivity",
        "responsive-a11y",
      ]).has(s.id)
    )
      .map((s, idx) => `${idx + 1}. ${s.title}: ${s.directive}`)
      .join("\n");

    if (opts.role === "planner") {
      return `${EXACT_HOMEPAGE_REPLICA_SKILL}

SUPPORTING ENGINEERING RULES:
${replicaSkills}

PLANNER EXACT REPLICA EXTRACTION REQUIREMENT:
Analyze the uploaded image pixel by pixel and populate exactReplicaSpec accurately:
- brandName: exact visible brand/logo name
- headerNavItems: exact visible navbar links in left-to-right order
- colorHexTokens: exact extracted hex colors (--bg, --header-bg, --hero-bg, --surface, --ink, --ink-muted, --border, --accent, --btn-bg, --btn-text)
- typographyStyle: exact font personality, casing, weights, and scale
- heroExactTextAndLayout: exact hero column split, alignment, headline line breaks, eyebrow, CTAs, and spacing
- exactSectionsInOrder: ONLY the sections visibly present in the uploaded image, top-to-bottom (do NOT invent extra sections!)
- focalVisualDescriptions: exact color, silhouette, framing, and contents of each image/graphic/card visual to recreate via inline SVG + CSS gradients
- borderRadiusAndShadowStyle: exact corner radius and hairline/shadow feel
- doNotAdd: list unrequested SaaS extras (pricing, FAQ, testimonials, etc.) that are NOT in the image so the Builder omits them.
Also set isIncrementalModification: false whenever building/replacing the homepage from the image.`;
    }

    return `${EXACT_HOMEPAGE_REPLICA_SKILL}

SUPPORTING ENGINEERING RULES:
${replicaSkills}`;
  }

  const skillIds =
    opts.mode === "web_design_refinement"
      ? new Set(["design-tokens", "section-detailing", "real-interactivity", "responsive-a11y"])
      : new Set(WEB_DESIGN_SKILL_DEFINITIONS.map((s) => s.id));

  const selectedSkills = WEB_DESIGN_SKILL_DEFINITIONS.filter((s) => skillIds.has(s.id))
    .map((s, idx) => `${idx + 1}. ${s.title}: ${s.directive}`)
    .join("\n");

  const header =
    opts.mode === "homepage_image_detail"
      ? `${HOMEPAGE_IMAGE_DETAIL_SKILL}\n\n`
      : opts.mode === "web_design_greenfield"
      ? `WEB DESIGN SKILLS PACK (FULL GREENFIELD CRAFT):\n`
      : `WEB DESIGN SKILLS PACK (TARGETED REFINEMENT & CONTINUITY):\n`;

  if (opts.role === "planner") {
    const extraPlannerNote =
      opts.mode === "homepage_image_detail"
        ? `\n\nPLANNER VISUAL AUDIT REQUIREMENT:
Populate designSystem with exact extracted palette hex tokens, font pairing, mood, spacingAndGrid, surfaceAndDepth, heroLayout, and visualMotifs observed in the uploaded image(s), plus sectionBlueprints covering every visible region AND cohesive below-the-fold expansions.`
        : `\n\nPLANNER DESIGN REQUIREMENT:
Populate designSystem with palette hex tokens, font pairing, mood, spacingAndGrid, surfaceAndDepth, heroLayout, and visualMotifs, and list rich sectionBlueprints for the page.`;
    return `${header}${selectedSkills}${extraPlannerNote}`;
  }

  return `${header}APPLIED DESIGN ENGINEERING SKILLS:\n${selectedSkills}`;
}
