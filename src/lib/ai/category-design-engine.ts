export type WebsiteCategoryId =
  | "saas"
  | "ai-product"
  | "business"
  | "portfolio"
  | "ecommerce"
  | "education"
  | "healthcare"
  | "dashboard"
  | "agency"
  | "personal"
  | "startup"
  | "documentation";

export interface WebsiteCategoryBlueprint {
  id: WebsiteCategoryId;
  label: string;
  visualDirection: string;
  paletteDirection: string;
  typographyDirection: string;
  recommendedSections: string[];
  coreInteractions: string[];
  animationStrategy: string[];
}

export const WEBSITE_CATEGORY_BLUEPRINTS: readonly WebsiteCategoryBlueprint[] = [
  {
    id: "saas",
    label: "SaaS Landing Page",
    visualDirection: "Crisp product-led architecture with live UI preview frames, clear hierarchy, and high-contrast conversion bands.",
    paletteDirection: "Off-white or deep-slate canvas, refined hairline borders, crisp neutral inks, single disciplined brand accent (emerald, cobalt, burnt orange, or deep teal — avoid cliché neon-purple).",
    typographyDirection: "Geometric sans display (Plus Jakarta Sans / Space Grotesk / Inter) with tight headline tracking and tabular numerals for pricing & metrics.",
    recommendedSections: [
      "Sticky translucent navigation bar with logo, concise links, sign-in, and primary CTA",
      "Conversion hero with eyebrow badge, headline, subcopy, dual CTAs, and layered interactive product preview",
      "Partner/customer trust bar or key capability strip",
      "Alternating product feature & benefit showcase with live UI state previews",
      "Interactive workflow / how-it-works tabs or steps",
      "Transparent pricing tier switcher (Monthly / Annual) with clear CTAs",
      "FAQ accordion & final conversion CTA banner",
      "Structured multi-column footer with validated newsletter/contact input",
    ],
    coreInteractions: [
      "Interactive Monthly/Annual billing toggle updating all prices",
      "Tabbed product feature switcher changing preview content",
      "Expandable FAQ accordion with keyboard accessibility",
      "Working contact/demo modal with inline validation and confirmation toast",
      "Responsive mobile navigation drawer",
    ],
    animationStrategy: [
      "Above-the-fold hero fade-rise with immediate visibility fallback",
      "Scroll-triggered staggered reveals on feature cards (transform + opacity only)",
      "Smooth active pill slide on pricing and feature tabs",
      "Tactile hover elevation on cards and subtle arrow glide on CTAs",
    ],
  },
  {
    id: "ai-product",
    label: "AI Product Website",
    visualDirection: "Futuristic-yet-restrained technical clarity combining dark/light contrast, live prompt sandbox aesthetics, and precision grid hairlines.",
    paletteDirection: "Obsidian charcoal or crisp alabaster canvas, slate surfaces, precision hairlines, luminous cyan/amber/teal signal accent with strong text contrast.",
    typographyDirection: "Technical display sans paired with crisp body sans and monospace labels (JetBrains Mono / IBM Plex Mono) for prompts, tokens, and benchmarks.",
    recommendedSections: [
      "Minimal top navigation with model/docs links and Try Now CTA",
      "Interactive hero featuring live prompt-to-output demo panel alongside headline & CTAs",
      "Capability matrix / bento grid explaining reasoning, speed, privacy, and API ergonomics",
      "Interactive code/API example tabs (cURL, TypeScript, Python) with copy-to-clipboard",
      "Architecture pipeline visual (Input -> Processing -> Output)",
      "Usage tiers or enterprise contact band & FAQ",
      "Clean technical footer with docs & status links",
    ],
    coreInteractions: [
      "Interactive prompt preset switcher updating simulated preview output cleanly",
      "Tabbed API code snippet viewer with working Copy button & feedback toast",
      "Expandable benchmark/capability cards",
      "Early-access / waitlist form with validation",
    ],
    animationStrategy: [
      "Subtle GPU-composited radial ambient gradient pulse on hero backdrop",
      "Staggered terminal/pipeline step reveal with reduced-motion fallback",
      "Smooth tab indicator transitions and crisp button press micro-interactions",
    ],
  },
  {
    id: "business",
    label: "Business Website",
    visualDirection: "Trustworthy, polished corporate editorial feel focused on clarity, services, credentials, and direct lead capture.",
    paletteDirection: "Warm light neutral or crisp white canvas, deep navy/forest/charcoal primary, muted slate body text, understated gold/terracotta/teal accent.",
    typographyDirection: "Refined serif or structured sans headings paired with highly readable sans body text.",
    recommendedSections: [
      "Clear navigation bar with services, about, case studies, contact CTA, and mobile menu",
      "Split hero with strong business value proposition, key credibility metrics, and consultation CTA",
      "Core services grid with detail modal or expandable specs",
      "Why choose us / verified process timeline",
      "Industry focus or case study highlights (clearly realistic domain copy)",
      "Contact & consultation section with validated inquiry form + office info",
      "Multi-column corporate footer",
    ],
    coreInteractions: [
      "Service detail modal or slide-over drawer",
      "Process step accordion or selector",
      "Validated consultation inquiry form with inline errors and confirmation toast",
      "Smooth section navigation and mobile drawer",
    ],
    animationStrategy: [
      "Restrained, authoritative fade-in-up scroll reveals",
      "Gentle hairline underline reveal on nav links",
      "Subtle card border/shadow transition on hover",
    ],
  },
  {
    id: "portfolio",
    label: "Portfolio Website",
    visualDirection: "Art-directed editorial showcase prioritizing bold typography, negative space, visual rhythm, and project storytelling.",
    paletteDirection: "Warm archival paper (#F4F1EA), gallery white, or crisp ink-black canvas with minimal monochrome inks and one signature accent.",
    typographyDirection: "Editorial serif or condensed display wordmark paired with clean sans body and uppercase monospace index numbers (01, 02, 03).",
    recommendedSections: [
      "Minimal sticky header with wordmark, Selected Work, About, Contact, and mobile drawer",
      "Editorial hero statement with role, availability badge, and featured focal artwork/composition",
      "Filterable Selected Works gallery (All / Web / Product / Brand / Motion) with case-study modal",
      "Capabilities, tools, and career timeline band",
      "About / creative philosophy split layout",
      "Direct contact / project inquiry CTA + validated email form",
      "Clean signature footer with social links",
    ],
    coreInteractions: [
      "Category filter pills smoothly filtering project grid",
      "Rich project case-study modal/drawer showing role, stack, challenge, outcome, and next/prev navigation",
      "Copy-email button with confirmation toast",
      "Validated inquiry form",
    ],
    animationStrategy: [
      "Mask/fade-up editorial headline entrance on initial load",
      "Subtle scale & parallax-feel frame hover on project cards",
      "Staggered index reveal for timeline and skills rows",
    ],
  },
  {
    id: "ecommerce",
    label: "E-Commerce Website",
    visualDirection: "Clean merchandising clarity focused on scannable product photography frames, variants, filters, pricing, and frictionless cart UX.",
    paletteDirection: "Neutral gallery white or warm alabaster background so products lead, sharp charcoal ink, high-contrast Add-to-Cart button, clear sale/stock badges.",
    typographyDirection: "Clean modern sans with crisp product titles, tabular currency formatting, and tight uppercase badges.",
    recommendedSections: [
      "Announcement strip + sticky storefront header with search bar, category links, wishlist count, and cart drawer trigger",
      "Seasonal/featured collection hero with primary Shop CTA and featured product showcase",
      "Category quick-filter strip / featured collections grid",
      "Interactive product catalog grid with search, category filter, price sort, quick-view modal, wishlist heart toggle, and Add to Cart",
      "Store trust badges (shipping, returns, warranty, secure checkout)",
      "Slide-over shopping cart drawer with quantity +/- controls, subtotal, coupon input, and demo checkout summary",
      "Structured storefront footer with newsletter & policy links",
    ],
    coreInteractions: [
      "Live search, category filter pills, and price sorting with Reset Filters empty state",
      "Working shopping cart drawer (add/remove/qty +/-/subtotal/tax calculation)",
      "Wishlist toggle persisted in React state/localStorage",
      "Product quick-view modal with size/color variant selection",
    ],
    animationStrategy: [
      "Snappy slide-in cart drawer and quick-view modal scale transition",
      "Micro heart-pop/badge bounce when adding to wishlist or cart",
      "Subtle product image frame zoom on hover without layout shift",
    ],
  },
  {
    id: "education",
    label: "Education Platform",
    visualDirection: "Welcoming, structured learning experience designed for focus, curriculum clarity, progress visibility, and student motivation.",
    paletteDirection: "Clean warm-white or soft cream canvas, trusted indigo/teal/forest primary, warm amber progress accents, calm legible surfaces.",
    typographyDirection: "Friendly legible sans (DM Sans / Plus Jakarta Sans / Inter) with strong heading hierarchy and crisp progress readouts.",
    recommendedSections: [
      "Header with Courses, Learning Paths, Instructors, My Progress indicator, and enroll CTA",
      "Goal-oriented hero with topic search bar, track highlights, and sample lesson preview card",
      "Filterable course catalog (level, category, duration) with enrollment & progress badges",
      "Interactive curriculum syllabus accordion showing modules, durations, and preview toggle",
      "Instructor profiles band & structured learning path roadmap",
      "Student progress / quiz check-in widget (interactive mini assessment)",
      "Accessible education footer with resources & help links",
    ],
    coreInteractions: [
      "Course catalog search + category/level filters",
      "Interactive syllabus accordion marking lessons complete and updating progress bar live",
      "Enrollment modal or saved-courses bookmark list",
      "Interactive mini-quiz or skill check widget with instant feedback",
    ],
    animationStrategy: [
      "Smooth progress bar fill animations as lessons are completed",
      "Clean accordion height/opacity transitions",
      "Calm staggered card entrances optimized for mobile readability",
    ],
  },
  {
    id: "healthcare",
    label: "Healthcare Website",
    visualDirection: "Calm, accessible, high-trust clinical clarity prioritizing legibility, reassuring hierarchy, specialties, and effortless appointment booking.",
    paletteDirection: "Bright clean white/soft-ice canvas, calming teal/slate-blue primary, subtle sage-green wellness accents, zero harsh neon or clutter.",
    typographyDirection: "Clear high-legibility sans with generous line height (1.6+) and high contrast (>= 4.5:1) for accessibility across age groups.",
    recommendedSections: [
      "Accessible header with emergency/hours strip, Departments, Doctors, Patient Info, and Book Appointment CTA",
      "Reassuring split hero with clear care focus, quick-access triage/booking card, and accreditation badges",
      "Medical specialties & departments grid with detail drawers",
      "Doctor directory with specialty filter, availability pills, and profile modal",
      "Step-by-step patient visit guide & accepted insurance / FAQ accordion",
      "Appointment booking section with department, doctor, date/slot selector, validation, and confirmation summary",
      "Clear clinic footer with address, hours, accessibility notes, and contact details",
    ],
    coreInteractions: [
      "Doctor directory filtering by specialty/availability",
      "Interactive appointment booking flow (department -> doctor -> slot -> validated form -> confirmation card)",
      "Accessible FAQ & preparation accordion",
      "Emergency hours quick modal/banner",
    ],
    animationStrategy: [
      "Gentle, low-amplitude opacity/slide transitions (respecting accessibility and reduced motion)",
      "Zero distracting flashing or parallax effects",
      "Clear focus-visible outlines and smooth drawer transitions",
    ],
  },
  {
    id: "dashboard",
    label: "Dashboard Application",
    visualDirection: "High-signal operational workspace balancing clean data density, scannable KPIs, interactive charts, and crisp sidebar/topbar navigation.",
    paletteDirection: "Clean alabaster light mode OR deep charcoal dark mode with distinct surface tiers, neutral hairline borders, and semantic status colors (emerald, amber, rose).",
    typographyDirection: "Neutral geometric sans with tabular-nums on every metric, table figure, timestamp, and badge.",
    recommendedSections: [
      "Collapsible sidebar navigation + mobile drawer + slim topbar with search, date range selector, and notifications",
      "KPI stat row with delta indicators and mini SVG sparklines",
      "Primary interactive SVG/Recharts chart panel with timeframe switcher",
      "Filterable, sortable data table with status pills, row selection, and detail slide-over drawer",
      "Activity feed or secondary breakdown widgets",
      "Settings / preferences view tab with live state toggles",
    ],
    coreInteractions: [
      "Working sidebar view switching (Overview, Analytics, Records, Activity, Settings)",
      "Global search + status filter + date range switcher updating metrics/charts/rows",
      "Row detail slide-over drawer and create-record modal with validation",
      "CSV export or notification read-state toggle",
    ],
    animationStrategy: [
      "Subtle dashboard entrance stagger across KPI cards and widgets",
      "Smooth chart bar/line draw transitions and tab underline slides",
      "Clean slide-over drawer transitions with Escape dismissal",
    ],
  },
  {
    id: "agency",
    label: "Agency Website",
    visualDirection: "Confident, editorial-creative layout highlighting craft, capabilities, selected client case studies, and process clarity.",
    paletteDirection: "High-contrast studio neutral (ink black, warm bone, or stone) paired with one bold signature accent color.",
    typographyDirection: "Expressive oversized display headings paired with refined editorial sans and sharp uppercase metadata labels.",
    recommendedSections: [
      "Bold minimal header with agency mark, Work, Services, Process, About, and Start a Project CTA",
      "Showstopping editorial hero with tight headline, concise positioning, and visual reel/showcase grid",
      "Selected case studies with filter tabs and rich modal breakdown",
      "Capabilities / services index with expandable deliverables",
      "Interactive creative process stages (Discover -> Design -> Build -> Launch)",
      "Brief/project inquiry CTA section with budget & timeline selector",
      "Clean studio footer with global locations & social links",
    ],
    coreInteractions: [
      "Case-study discipline filter + detailed modal view",
      "Expandable services deliverables rows",
      "Interactive project brief form with scope chips, validation, and confirmation toast",
      "Smooth mobile overlay menu",
    ],
    animationStrategy: [
      "Editorial curtain/mask reveal for hero typography",
      "Smooth hover image-frame zoom and directional arrow micro-interactions",
      "Staggered process step reveals on scroll",
    ],
  },
  {
    id: "personal",
    label: "Personal Website",
    visualDirection: "Authentic, calm, personality-forward design emphasizing writing, projects, bio, and easy human connection.",
    paletteDirection: "Warm light paper or calm dark slate with soft organic ink tones and one understated personal accent.",
    typographyDirection: "Humanist serif or clean sans paired with comfortable reading measure (62-68ch).",
    recommendedSections: [
      "Simple header with name/monogram, About, Projects, Notes/Writing, and Contact",
      "Warm personal hero with intro, current focus badge, and portrait/monogram frame",
      "Featured projects list with tags and preview modals",
      "Recent notes / articles reader modal",
      "Now / interests / skills compact grid",
      "Friendly contact form with copy-email button & social footer",
    ],
    coreInteractions: [
      "Article/note reader modal with clean reading view",
      "Project tag filtering",
      "Copy email address button + toast",
      "Validated message form",
    ],
    animationStrategy: [
      "Soft calm opacity/translate reveals",
      "Gentle link underline glides and light hover elevation",
    ],
  },
  {
    id: "startup",
    label: "Startup Website",
    visualDirection: "High-momentum product storytelling balancing bold ambition, crisp visual proof, speed, and crystal-clear early-access CTA.",
    paletteDirection: "Crisp dark-to-light contrast or energetic editorial palette with decisive CTA color and sharp hairline geometry.",
    typographyDirection: "Bold modern display headline font with crisp supporting sans and clear value statements.",
    recommendedSections: [
      "Focused sticky navbar with Product, How It Works, Vision, Waitlist CTA",
      "High-momentum hero with sharp problem-solution headline, waitlist email form, and interactive visual mockup",
      "Problem vs. Solution split comparison",
      "Key product pillars bento grid with crisp SVG visuals",
      "Interactive product tour / milestone timeline",
      "Founder mission strip & FAQ accordion",
      "Bottom waitlist CTA band & crisp startup footer",
    ],
    coreInteractions: [
      "Inline waitlist signup with email validation and instant position/confirmation feedback",
      "Interactive Problem/Solution or product tour tab switcher",
      "Roadmap milestone explorer & FAQ accordion",
    ],
    animationStrategy: [
      "Crisp hero stagger entrance (above-the-fold visible immediately)",
      "Subtle ambient gradient drift on CTA banner",
      "Snappy hover and tab transitions with reduced-motion respect",
    ],
  },
  {
    id: "documentation",
    label: "Documentation Website",
    visualDirection: "Ultra-readable developer reference with disciplined hierarchy, instant search, persistent sidebar, and clean code blocks.",
    paletteDirection: "Neutral high-contrast paper/white light mode with optional crisp dark toggle, subtle borders, and syntax-friendly muted code surfaces.",
    typographyDirection: "Neutral UI sans (Inter / system-ui) paired with clear monospace (JetBrains Mono / ui-monospace) for endpoints, flags, and code.",
    recommendedSections: [
      "Slim sticky topbar with brand, version badge, instant search trigger, light/dark toggle, and mobile sidebar toggle",
      "Left collapsible section sidebar (Getting Started, Core Concepts, API Reference, Guides, FAQ)",
      "Structured main article column with breadcrumbs, prose hierarchy, callout alerts, parameter tables, and tabbed code blocks with copy button",
      "Right 'On this page' anchor outline on desktop",
      "Previous / Next doc navigation cards & concise footer",
    ],
    coreInteractions: [
      "Instant documentation search filtering pages & headings with keyboard shortcut (/) or Cmd+K",
      "Working left sidebar switching full documentation pages cleanly",
      "Tabbed code examples (JS / TS / cURL) with working Copy button & confirmation",
      "Light/dark theme switcher & mobile drawer sidebar",
    ],
    animationStrategy: [
      "Fast, non-distracting micro-transitions (sidebar active highlight, copy checkmark pop, modal search fade)",
      "Zero decorative heavy animations that interfere with reading",
    ],
  },
] as const;

const BLUEPRINT_MAP = new Map<WebsiteCategoryId, WebsiteCategoryBlueprint>(
  WEBSITE_CATEGORY_BLUEPRINTS.map((b) => [b.id, b])
);

export function resolveWebsiteCategoryBlueprint(
  prompt: string,
  applicationType = ""
): WebsiteCategoryBlueprint {
  const combined = `${applicationType} ${prompt}`.toLowerCase();

  if (/\b(docs?|documentation|api reference|sdk guide|knowledge base|wiki|manual)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("documentation")!;
  }
  if (/\b(health\s*care|medical|clinic|hospital|doctor|dental|therapy|patient|wellness|pharmacy|telemedicine)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("healthcare")!;
  }
  if (/\b(education|learning|lms|course|student|teacher|academy|school|college|tutoring|classroom|exam)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("education")!;
  }
  if (/\b(e-?commerce|online shop|shopping|store|marketplace|cart|checkout|wishlist|product catalog|merch)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("ecommerce")!;
  }
  if (/\b(admin dashboard|analytics dashboard|dashboard|control panel|monitoring|telemetry|crm|erp|metrics panel)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("dashboard")!;
  }
  if (/\b(ai product|llm|copilot|ai agent|machine learning|generative ai|chatbot product|neural|model api|prompt studio)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("ai-product")!;
  }
  if (/\b(creative agency|digital agency|design agency|marketing agency|studio agency|branding agency|agency)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("agency")!;
  }
  if (/\b(personal site|personal website|my bio|about me|blog & bio|digital garden|resume site|cv site)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("personal")!;
  }
  if (/\b(portfolio|case stud|selected work|designer portfolio|developer portfolio|freelancer|photographer)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("portfolio")!;
  }
  if (/\b(startup|waitlist|early access|seed stage|launch site|product hunt|beta launch)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("startup")!;
  }
  if (/\b(saas|subscription|pricing tier|multi-tenant|b2b software|workflow platform|cloud app)\b/.test(combined)) {
    return BLUEPRINT_MAP.get("saas")!;
  }
  return BLUEPRINT_MAP.get("business")!;
}

export function buildCategoryDesignPrompt(
  blueprint: WebsiteCategoryBlueprint,
  opts?: { isFollowUp?: boolean }
): string {
  const modeNote = opts?.isFollowUp
    ? "Apply these category principles ONLY where refining or adding new sections — preserve existing working design tokens, routes, and components."
    : "Use this category-specific architecture so the site feels purpose-built for its domain (never recycle a generic template).";

  return `CATEGORY-SPECIFIC DESIGN & ANIMATION BLUEPRINT (${blueprint.label.toUpperCase()}):
${modeNote}
- Visual Direction: ${blueprint.visualDirection}
- Palette Direction: ${blueprint.paletteDirection}
- Typography Direction: ${blueprint.typographyDirection}
- Tailored Section Structure:
${blueprint.recommendedSections.map((s, i) => `  ${i + 1}. ${s}`).join("\n")}
- Real Working Interactions:
${blueprint.coreInteractions.map((c) => `  - ${c}`).join("\n")}
- Curated Animation Strategy (GPU-composited transform/opacity, zero CLS, mobile-safe, prefers-reduced-motion):
${blueprint.animationStrategy.map((a) => `  - ${a}`).join("\n")}`;
}
