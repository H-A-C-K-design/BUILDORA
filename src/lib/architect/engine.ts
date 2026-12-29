import type {
  ArchitectState,
  CatalogAssetRef,
  ClarificationQuestion,
  CompletenessStatus,
  ProjectCategory,
  ProjectRequirements,
  ProjectSpecificationPlan,
  PromptIntent,
  QuestionInputType,
} from "./types.ts";
import { matchBuildoraCatalogForPrompt } from "./catalog-matcher.ts";

export function detectProjectCategory(prompt: string): ProjectCategory {
  const p = prompt.toLowerCase();
  if (/(e-?commerce|online shop|shopping|store|marketplace|cart|checkout|wishlist|product inventory)/i.test(p)) {
    return "E-commerce";
  }
  if (/(learning|lms|course|student|teacher|recorded lesson|quiz|classroom|education|academy)/i.test(p)) {
    return "Education platform";
  }
  if (/(portfolio|personal site|showcase my work|case stud|freelancer)/i.test(p)) {
    return "Portfolio";
  }
  if (/(admin dashboard|analytics dashboard|soc dashboard|monitoring dashboard|control panel|telemetry)/i.test(p)) {
    return "Admin dashboard";
  }
  if (/(saas|subscription|billing|pricing tier|multi-tenant|api platform|workspace app)/i.test(p)) {
    return "SaaS application";
  }
  if (/(social|community|feed|followers|messaging|chat app|forum|post likes)/i.test(p)) {
    return "Social platform";
  }
  if (/(management system|inventory system|crm|erp|hospital|clinic|hotel|school management|booking system|hr system)/i.test(p)) {
    return "Management system";
  }
  if (/(todo|task manager|habit|kanban|notes|calendar|productivity|pomodoro|tracker)/i.test(p)) {
    return "Productivity application";
  }
  if (/(landing page|business website|agency site|company site|marketing site|brochure)/i.test(p)) {
    return "Business website";
  }
  return "Custom web application";
}

export function classifyPromptIntent(
  prompt: string,
  hasExistingFiles: boolean
): PromptIntent {
  const trimmed = prompt.trim();
  const lower = trimmed.toLowerCase();

  // Security audit / hardening request
  if (
    /^(make|keep|audit|check|scan|review)\s+(the\s+|this\s+|my\s+)?(app|application|site|website|project|code)?\s*(more\s+)?(secure|safe|hardened)\b|\bsecurity\s+(audit|scan|review|check|hardening)\b/i.test(
      lower
    )
  ) {
    return "security_audit";
  }

  // Modification intent when workspace already has code
  if (
    hasExistingFiles &&
    /\b(change|update|modify|edit|add|remove|delete|fix|repair|replace|move|resize|style|theme|color|background|dark|light|wishlist|search|filter|button|navbar|footer|header|page|tab|modal|database|auth|login|component|animation|responsive|mobile)\b/i.test(
      lower
    ) &&
    !/\b(start over|from scratch|brand new|rebuild everything|create a new app)\b/i.test(lower)
  ) {
    return "modification";
  }

  // Simple one-page landing / brochure site — skip unnecessary architecture questions
  if (
    /\b(simple|quick|basic|minimal)\b.*\b(one[- ]?page|landing page|business website|homepage|static site)\b|\b(one[- ]?page)\s+(business\s+)?(landing page|website|site)\b/i.test(
      lower
    )
  ) {
    return "greenfield_simple";
  }

  return "greenfield_complex";
}

export function buildBaseRequirements(opts: {
  prompt: string;
  projectName: string;
  databasePreference?: string;
  authRequired?: boolean;
  prior?: Partial<ProjectRequirements> | null;
  selectedCatalog?: {
    components?: CatalogAssetRef[];
    animations?: CatalogAssetRef[];
    templates?: CatalogAssetRef[];
  };
}): ProjectRequirements {
  const p = opts.prompt;
  const lower = p.toLowerCase();
  const category =
    opts.prior?.category && classifyPromptIntent(p, Boolean(opts.prior?.originalPrompt)) === "modification"
      ? opts.prior.category
      : detectProjectCategory(p);

  const roles = new Set<string>(opts.prior?.userRoles ?? []);
  if (/\bcustomer|buyer|shopper\b/i.test(lower)) roles.add("Customer");
  if (/\badmin|administrator\b/i.test(lower)) roles.add("Administrator");
  if (/\bseller|vendor|merchant\b/i.test(lower)) roles.add("Seller");
  if (/\bstudent|learner\b/i.test(lower)) roles.add("Student");
  if (/\bteacher|instructor|educator|mentor\b/i.test(lower)) roles.add("Teacher");
  if (/\buser|member\b/i.test(lower) && roles.size === 0) roles.add("User");

  const features = new Set<string>(opts.prior?.features ?? []);
  const featureChecks: Array<[RegExp, string]> = [
    [/inventory|stock/i, "Product inventory management"],
    [/order track/i, "Order tracking"],
    [/wishlist|favorite|saved item/i, "Wishlist / saved items"],
    [/cart|checkout/i, "Shopping cart & checkout"],
    [/recorded course|recorded lesson|video course/i, "Recorded courses"],
    [/live class|webinar|streaming/i, "Live classes"],
    [/progress|completion|analytics/i, "Progress tracking & analytics"],
    [/assessment|quiz|exam|assignment/i, "Assessments & quizzes"],
    [/registration|signup|sign up|login|auth/i, "Authentication & registration"],
    [/search/i, "Search & filtering"],
    [/contact form/i, "Validated contact form"],
    [/gallery|project showcase|case stud/i, "Project showcase gallery"],
    [/billing|subscription|pricing/i, "Subscription plans & billing"],
    [/admin dashboard/i, "Admin dashboard"],
    [/customer dashboard/i, "Customer dashboard"],
    [/dark|light mode|theme toggle/i, "Theme switcher"],
    [/animation|reveal|motion/i, "Scroll-reveal & motion effects"],
  ];
  for (const [re, label] of featureChecks) {
    if (re.test(lower)) features.add(label);
  }

  const matched = matchBuildoraCatalogForPrompt({ prompt: p, category });
  const mergeRefs = (existing: CatalogAssetRef[] | undefined, extra: CatalogAssetRef[] | undefined, fallback: CatalogAssetRef[]) => {
    const map = new Map<string, CatalogAssetRef>();
    for (const r of [...(existing ?? []), ...(extra ?? [])]) map.set(r.id, r);
    if (map.size === 0) {
      for (const r of fallback) map.set(r.id, r);
    }
    return Array.from(map.values());
  };

  return {
    projectName: opts.prior?.projectName || opts.projectName,
    category,
    purpose: opts.prior?.purpose || p.trim().slice(0, 280),
    targetAudience: opts.prior?.targetAudience || inferAudience(category),
    userRoles: Array.from(roles),
    pages: opts.prior?.pages?.length ? opts.prior.pages : inferDefaultPages(category),
    features: Array.from(features),
    frontendRequirements: opts.prior?.frontendRequirements?.length
      ? opts.prior.frontendRequirements
      : ["Responsive React + Tailwind CSS", "Accessible keyboard & mobile navigation", "Buildora catalog UI & motion imports"],
    backendRequirements: opts.prior?.backendRequirements?.length
      ? opts.prior.backendRequirements
      : category === "Business website" || category === "Portfolio"
      ? ["Client-side form validation with optional API handler"]
      : ["Protected REST API handlers with Zod validation"],
    databasePreference:
      opts.databasePreference ||
      opts.prior?.databasePreference ||
      detectDatabasePreference(p) ||
      "Cloud Firestore",
    authRequired:
      opts.authRequired ??
      opts.prior?.authRequired ??
      /\b(login|register|signup|auth|dashboard|role|student|teacher|customer|admin|account)\b/i.test(lower),
    integrations: opts.prior?.integrations ?? [],
    designPreferences: opts.prior?.designPreferences || inferDesignPreferences(p, category),
    deploymentPreferences: opts.prior?.deploymentPreferences || "Buildora Live Sandbox + Next.js Cloud Deployment",
    securityRequirements: opts.prior?.securityRequirements?.length
      ? opts.prior.securityRequirements
      : ["Input validation", "Secret redaction & env-only keys", "Static SAST check"],
    selectedComponents: mergeRefs(
      opts.prior?.selectedComponents,
      opts.selectedCatalog?.components,
      matched.components
    ),
    selectedAnimations: mergeRefs(
      opts.prior?.selectedAnimations,
      opts.selectedCatalog?.animations,
      matched.animations
    ),
    selectedMotionTemplates: mergeRefs(
      opts.prior?.selectedMotionTemplates,
      opts.selectedCatalog?.templates,
      matched.templates
    ),
    originalPrompt: opts.prior?.originalPrompt || p.trim(),
    confirmed: Boolean(opts.prior?.confirmed),
    updatedAt: new Date().toISOString(),
  };
}

function inferAudience(category: ProjectCategory): string {
  switch (category) {
    case "E-commerce":
      return "Online shoppers and store operators";
    case "Education platform":
      return "Students, instructors, and academic coordinators";
    case "Portfolio":
      return "Recruiters, clients, and collaborators";
    case "SaaS application":
      return "Teams and paying software subscribers";
    case "Admin dashboard":
      return "Internal analysts, operators, and administrators";
    case "Management system":
      return "Staff, managers, and organization members";
    case "Business website":
      return "Prospective clients and website visitors";
    default:
      return "End users interacting with the web application";
  }
}

function inferDefaultPages(category: ProjectCategory): string[] {
  switch (category) {
    case "Portfolio":
      return ["Home / Hero", "Projects Gallery", "About & Experience", "Contact"];
    case "E-commerce":
      return ["Storefront", "Product Catalog", "Product Detail", "Cart & Checkout", "Customer Dashboard", "Admin Dashboard"];
    case "Education platform":
      return ["Landing / Catalog", "Course Player", "Student Dashboard", "Teacher Studio", "Assessments"];
    case "SaaS application":
      return ["Landing & Pricing", "Authentication", "Workspace Dashboard", "Billing & Settings"];
    case "Admin dashboard":
      return ["Overview", "Analytics", "Management Table", "Alerts", "Settings"];
    case "Business website":
      return ["Hero", "Features / Services", "About & Trust", "FAQ", "Contact & Footer"];
    default:
      return ["Home", "Core Workspace", "Detail View", "Settings"];
  }
}

function detectDatabasePreference(prompt: string): string | null {
  if (/\bpostgresql|postgres\b/i.test(prompt)) return "PostgreSQL";
  if (/\bsupabase\b/i.test(prompt)) return "Supabase";
  if (/\bfirebase|firestore\b/i.test(prompt)) return "Cloud Firestore";
  if (/\bmongodb|mongo\b/i.test(prompt)) return "MongoDB";
  return null;
}

function inferDesignPreferences(prompt: string, category: ProjectCategory): string {
  if (/dark blue|navy/i.test(prompt)) return "Deep navy / dark blue theme with high-contrast typography";
  if (/dark mode|dark theme/i.test(prompt)) return "Modern dark slate theme with crisp accent highlights";
  if (/minimal|editorial|stone/i.test(prompt)) return "Warm editorial minimalist palette with generous whitespace";
  if (category === "Admin dashboard") return "Clean operational dashboard with crisp borders and tabular numerals";
  return "Refined, domain-matched light palette with accessible contrast and smooth reveal motion";
}

/**
 * Generates dynamic, domain-specific clarification questions (max 3 per batch)
 * skipping anything already answered in the prompt or prior answers.
 */
export function buildDynamicClarificationQuestions(opts: {
  prompt: string;
  requirements: ProjectRequirements;
  alreadyAnsweredFields: Set<string>;
  batchId: string;
}): ClarificationQuestion[] {
  const lower = opts.prompt.toLowerCase();
  const asked = opts.alreadyAnsweredFields;
  const now = new Date().toISOString();
  const candidates: Array<Omit<ClarificationQuestion, "status" | "batchId" | "createdAt">> = [];
  const cat = opts.requirements.category;

  if (cat === "Portfolio") {
    if (!asked.has("portfolio_type") && !/\b(personal|company|agency|studio)\b/i.test(lower)) {
      candidates.push({
        id: "q_portfolio_type",
        field: "portfolio_type",
        title: "Is this a personal portfolio or a company/studio showcase?",
        explanation: "This shapes the voice, navigation links, team section, and case-study layout.",
        inputType: "single",
        options: [
          { value: "Personal portfolio", label: "Personal portfolio", recommended: true },
          { value: "Agency / Studio portfolio", label: "Agency / Studio portfolio" },
          { value: "Freelancer showcase", label: "Freelancer showcase" },
        ],
        recommendedValue: "Personal portfolio",
        required: true,
      });
    }
    if (!asked.has("portfolio_sections") && !/\b(about|gallery|projects|blog|contact|resume|testimonials)\b/i.test(lower)) {
      candidates.push({
        id: "q_portfolio_sections",
        field: "portfolio_sections",
        title: "Which sections should your portfolio include?",
        explanation: "Selecting core sections up front keeps navigation focused and prevents bloat.",
        inputType: "multiple",
        options: [
          { value: "Projects Gallery", label: "Projects Gallery", recommended: true },
          { value: "About & Skills", label: "About & Skills", recommended: true },
          { value: "Contact Form", label: "Contact Form", recommended: true },
          { value: "Case Studies", label: "Case Studies" },
          { value: "Resume / Timeline", label: "Resume / Timeline" },
        ],
        recommendedValue: ["Projects Gallery", "About & Skills", "Contact Form"],
        required: false,
      });
    }
    if (!asked.has("cms_content") && !/\b(cms|manage content|admin|edit projects)\b/i.test(lower)) {
      candidates.push({
        id: "q_cms_content",
        field: "cms_content",
        title: "Do you want a built-in content editor to add/edit portfolio projects?",
        explanation: "Decides whether we generate structured seed data only or include CRUD state/database tables.",
        inputType: "yes_no",
        options: [
          { value: "no", label: "No — start with editable project data", recommended: true },
          { value: "yes", label: "Yes — include project manager / CMS" },
        ],
        recommendedValue: "no",
        required: false,
      });
    }
  } else if (cat === "E-commerce") {
    if (!asked.has("store_type") && !/\b(single[- ]vendor|multi[- ]vendor|marketplace|digital product)\b/i.test(lower)) {
      candidates.push({
        id: "q_store_type",
        field: "store_type",
        title: "What type of shopping platform are you building?",
        explanation: "Single-vendor vs. multi-vendor changes product ownership, seller dashboards, and cart splitting.",
        inputType: "single",
        options: [
          { value: "Single-vendor store", label: "Single-vendor store", recommended: true },
          { value: "Multi-vendor marketplace", label: "Multi-vendor marketplace" },
          { value: "Digital products store", label: "Digital products store" },
          { value: "Custom store", label: "Custom store" },
        ],
        recommendedValue: "Single-vendor store",
        required: true,
      });
    }
    const alreadyHasRoles =
      /\bcustomer\b/i.test(lower) && /\b(admin|administrator)\b/i.test(lower);
    if (!asked.has("user_roles") && !alreadyHasRoles) {
      candidates.push({
        id: "q_user_roles",
        field: "user_roles",
        title: "Which user roles should the store support?",
        explanation: "Roles define dashboards, route guards, and permission checks.",
        inputType: "multiple",
        options: [
          { value: "Customer", label: "Customer", recommended: true },
          { value: "Administrator", label: "Administrator", recommended: true },
          { value: "Seller", label: "Seller" },
          { value: "Delivery manager", label: "Delivery manager" },
        ],
        recommendedValue: ["Customer", "Administrator"],
        required: true,
      });
    }
    if (!asked.has("payment_mode") && !/\b(stripe|razorpay|paypal|no payment|cod|cash on delivery)\b/i.test(lower)) {
      candidates.push({
        id: "q_payment_mode",
        field: "payment_mode",
        title: "Which payment workflow do you need initially?",
        explanation: "Avoids adding unnecessary payment SDK complexity before you pick a live gateway.",
        inputType: "single",
        options: [
          { value: "No payment integration initially (mock checkout)", label: "No payment integration initially", recommended: true },
          { value: "Payment provider to be selected later", label: "Payment provider to be selected later" },
          { value: "Existing payment provider webhook", label: "Existing payment provider" },
        ],
        recommendedValue: "No payment integration initially (mock checkout)",
        required: false,
      });
    }
    if (!asked.has("inventory_tracking") && !(/\binventory\b/i.test(lower) && /\border tracking\b/i.test(lower))) {
      candidates.push({
        id: "q_inventory_tracking",
        field: "inventory_tracking",
        title: "Do you need order tracking and inventory management?",
        explanation: "Determines which tables, status workflows, and admin widgets to generate.",
        inputType: "single",
        options: [
          { value: "Both", label: "Both order tracking & inventory", recommended: true },
          { value: "Order tracking only", label: "Order tracking only" },
          { value: "Inventory only", label: "Inventory only" },
          { value: "Neither", label: "Neither" },
        ],
        recommendedValue: "Both",
        required: false,
      });
    }
  } else if (cat === "Education platform") {
    if (!asked.has("lms_features") && !(/\b(assessment|quiz)\b/i.test(lower) && /\blive class\b/i.test(lower))) {
      candidates.push({
        id: "q_lms_features",
        field: "lms_features",
        title: "Which additional learning modules should we include?",
        explanation: "Helps us scaffold the exact course tabs, data models, and teacher tools without clutter.",
        inputType: "multiple",
        options: [
          { value: "Assessments & Quizzes", label: "Assessments & Quizzes", recommended: true },
          { value: "Certificates & Progress Badges", label: "Certificates & Progress Badges", recommended: true },
          { value: "Live Classes Schedule", label: "Live Classes Schedule" },
          { value: "Discussion Q&A", label: "Discussion Q&A" },
        ],
        recommendedValue: ["Assessments & Quizzes", "Certificates & Progress Badges"],
        required: false,
      });
    }
    if (!asked.has("lms_access") && !/\b(student.*teacher|public|invite|paid|free)\b/i.test(lower)) {
      candidates.push({
        id: "q_lms_access",
        field: "lms_access",
        title: "How should courses and access roles work?",
        explanation: "Defines enrollment flow and whether students pay, enter an invite code, or enroll freely.",
        inputType: "single",
        options: [
          { value: "Open self-enrollment (Free)", label: "Open self-enrollment (Free)", recommended: true },
          { value: "Paid course checkout", label: "Paid course checkout" },
          { value: "Invite-only cohorts", label: "Invite-only cohorts" },
        ],
        recommendedValue: "Open self-enrollment (Free)",
        required: false,
      });
    }
    if (!asked.has("database") && !detectDatabasePreference(opts.prompt)) {
      candidates.push({
        id: "q_database",
        field: "database",
        title: "Which database should store courses, enrollments, and progress?",
        explanation: "Matches schema definitions and API persistence cleanly to your preferred stack.",
        inputType: "technology",
        options: [
          { value: "Cloud Firestore", label: "Cloud Firestore", recommended: true },
          { value: "PostgreSQL", label: "PostgreSQL" },
          { value: "Supabase", label: "Supabase" },
          { value: "MongoDB", label: "MongoDB" },
        ],
        recommendedValue: "Cloud Firestore",
        required: false,
      });
    }
  } else if (cat === "SaaS application") {
    if (!asked.has("saas_plans") && !/\b(free|pro|enterprise|tier|plan|pricing)\b/i.test(lower)) {
      candidates.push({
        id: "q_saas_plans",
        field: "saas_plans",
        title: "Which pricing or subscription model should we support?",
        explanation: "Determines pricing tables, usage limits, and billing UI inside the dashboard.",
        inputType: "single",
        options: [
          { value: "Freemium + Pro + Enterprise", label: "Freemium + Pro + Enterprise", recommended: true },
          { value: "Single monthly subscription", label: "Single monthly subscription" },
          { value: "Usage-based credits", label: "Usage-based credits" },
        ],
        recommendedValue: "Freemium + Pro + Enterprise",
        required: true,
      });
    }
    if (!asked.has("saas_teams") && !/\b(team|organization|multi-tenant|invite member)\b/i.test(lower)) {
      candidates.push({
        id: "q_saas_teams",
        field: "saas_teams",
        title: "Do users collaborate inside shared teams/workspaces?",
        explanation: "Affects workspace switching, member invites, and role-based permissions.",
        inputType: "yes_no",
        options: [
          { value: "yes", label: "Yes — include teams & roles", recommended: true },
          { value: "no", label: "No — single-user accounts first" },
        ],
        recommendedValue: "yes",
        required: false,
      });
    }
    if (!asked.has("database") && !detectDatabasePreference(opts.prompt)) {
      candidates.push({
        id: "q_database",
        field: "database",
        title: "Which database stack would you like to use?",
        explanation: "Sets up schema definitions and data access patterns right from the first generation.",
        inputType: "technology",
        options: [
          { value: "Cloud Firestore", label: "Cloud Firestore", recommended: true },
          { value: "PostgreSQL", label: "PostgreSQL" },
          { value: "Supabase", label: "Supabase" },
          { value: "Let Buildora recommend one", label: "Let Buildora recommend one" },
        ],
        recommendedValue: "Cloud Firestore",
        required: false,
      });
    }
  } else {
    if (!asked.has("database") && !detectDatabasePreference(opts.prompt) && !["Business website"].includes(cat)) {
      candidates.push({
        id: "q_database",
        field: "database",
        title: "Which database should your application use?",
        explanation: "Ensures generated schemas and data handlers align with your backend preference.",
        inputType: "technology",
        options: [
          { value: "Cloud Firestore", label: "Cloud Firestore", recommended: true },
          { value: "PostgreSQL", label: "PostgreSQL" },
          { value: "Supabase", label: "Supabase" },
          { value: "MongoDB", label: "MongoDB" },
          { value: "Let Buildora recommend one", label: "Let Buildora recommend one" },
        ],
        recommendedValue: "Cloud Firestore",
        required: false,
      });
    }
    if (!asked.has("design_mood") && !/\b(dark|light|minimal|neon|editorial|blue|red|green)\b/i.test(lower)) {
      candidates.push({
        id: "q_design_mood",
        field: "design_mood",
        title: "What visual style fits your brand best?",
        explanation: "Guides the palette, typography pairing, and Buildora animation presets we import.",
        inputType: "single",
        options: [
          { value: "Clean luminous light theme", label: "Clean luminous light theme", recommended: true },
          { value: "Modern dark navy dashboard", label: "Modern dark navy dashboard" },
          { value: "Warm editorial minimalism", label: "Warm editorial minimalism" },
        ],
        recommendedValue: "Clean luminous light theme",
        required: false,
      });
    }
  }

  return candidates.slice(0, 3).map((q) => ({
    ...q,
    status: "pending",
    batchId: opts.batchId,
    createdAt: now,
  }));
}

export function sanitizeLlmQuestions(
  rawQuestions: unknown,
  alreadyAnsweredFields: Set<string>,
  batchId: string
): ClarificationQuestion[] {
  if (!Array.isArray(rawQuestions)) return [];
  const validTypes = new Set<QuestionInputType>([
    "single",
    "multiple",
    "text",
    "number",
    "yes_no",
    "technology",
  ]);
  const seenFields = new Set<string>(alreadyAnsweredFields);
  const now = new Date().toISOString();
  const out: ClarificationQuestion[] = [];

  for (let i = 0; i < rawQuestions.length && out.length < 3; i += 1) {
    const r = rawQuestions[i] as Record<string, unknown> | null;
    if (!r || typeof r !== "object") continue;
    const title = String(r.title ?? "").trim();
    if (!title) continue;
    const rawField = String(r.field ?? title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40);
    if (!rawField || seenFields.has(rawField)) continue;
    seenFields.add(rawField);

    const inputType: QuestionInputType = validTypes.has(r.inputType as QuestionInputType)
      ? (r.inputType as QuestionInputType)
      : "single";

    const options = Array.isArray(r.options)
      ? r.options
          .map((o) => {
            if (typeof o === "string") {
              return { value: o, label: o };
            }
            const rec = o as Record<string, unknown> | null;
            const label = String(rec?.label ?? rec?.value ?? "").trim();
            if (!label) return null;
            return {
              value: String(rec?.value ?? label).trim(),
              label,
              ...(rec?.description ? { description: String(rec.description) } : {}),
              ...(rec?.recommended ? { recommended: true } : {}),
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
          .slice(0, 6)
      : [];

    if (inputType !== "text" && inputType !== "number" && options.length === 0) {
      options.push(
        { value: "Recommended default", label: "Use recommended default", recommended: true },
        { value: "Custom", label: "Custom (specify later)" }
      );
    }

    out.push({
      id: `q_${batchId}_${i + 1}`,
      field: rawField,
      title,
      explanation:
        String(r.explanation ?? "").trim() ||
        "This choice helps tailor the generated architecture, UI, and data schema.",
      inputType,
      options,
      recommendedValue:
        typeof r.recommendedValue === "string" || Array.isArray(r.recommendedValue)
          ? (r.recommendedValue as string | string[])
          : options.find((o) => o.recommended)?.value ?? options[0]?.value ?? null,
      required: Boolean(r.required),
      status: "pending",
      batchId,
      createdAt: now,
    });
  }

  return out;
}

export function applyAnswersToRequirements(
  req: ProjectRequirements,
  questions: ClarificationQuestion[],
  answers: Array<{ questionId: string; skipped?: boolean; value?: string | string[] | number | boolean | null }>
): {
  requirements: ProjectRequirements;
  updatedQuestions: ClarificationQuestion[];
} {
  const answerMap = new Map(answers.map((a) => [a.questionId, a]));
  const nextReq: ProjectRequirements = {
    ...req,
    userRoles: [...req.userRoles],
    pages: [...req.pages],
    features: [...req.features],
    integrations: [...req.integrations],
    securityRequirements: [...req.securityRequirements],
  };

  const updatedQuestions = questions.map((q) => {
    const incoming = answerMap.get(q.id);
    if (!incoming) return q;
    if (incoming.skipped) {
      return { ...q, status: "skipped" as const, answer: q.recommendedValue ?? null };
    }
    const val = incoming.value;
    const textVal = Array.isArray(val) ? val.join(", ") : String(val ?? "").trim();
    if (textVal) {
      const f = q.field.toLowerCase();
      if (f.includes("database")) {
        nextReq.databasePreference =
          textVal === "Let Buildora recommend one" ? "Cloud Firestore" : textVal;
      } else if (f.includes("role")) {
        const list = Array.isArray(val) ? val.map(String) : [textVal];
        nextReq.userRoles = Array.from(new Set([...nextReq.userRoles, ...list]));
        nextReq.authRequired = true;
      } else if (f.includes("section") || f.includes("page")) {
        const list = Array.isArray(val) ? val.map(String) : [textVal];
        nextReq.pages = Array.from(new Set([...nextReq.pages, ...list]));
      } else if (f.includes("feature") || f.includes("module") || f.includes("inventory")) {
        const list = Array.isArray(val) ? val.map(String) : [textVal];
        nextReq.features = Array.from(new Set([...nextReq.features, ...list]));
      } else if (f.includes("payment") || f.includes("integration")) {
        nextReq.integrations = Array.from(new Set([...nextReq.integrations, textVal]));
      } else if (f.includes("design") || f.includes("theme") || f.includes("mood")) {
        nextReq.designPreferences = textVal;
      } else if (f.includes("cms") || f.includes("content")) {
        if (textVal.toLowerCase() === "yes") {
          nextReq.features = Array.from(new Set([...nextReq.features, "Built-in CMS / Project editor"]));
          nextReq.authRequired = true;
        }
      } else if (f.includes("team")) {
        if (textVal.toLowerCase() === "yes") {
          nextReq.features = Array.from(new Set([...nextReq.features, "Shared teams & RBAC"]));
          nextReq.authRequired = true;
        }
      } else if (f.includes("security")) {
        nextReq.securityRequirements = Array.from(new Set([...nextReq.securityRequirements, textVal]));
      } else {
        nextReq.features = Array.from(new Set([...nextReq.features, `${q.title}: ${textVal}`]));
      }
    }
    return {
      ...q,
      status: "answered" as const,
      answer: val ?? null,
    };
  });

  nextReq.updatedAt = new Date().toISOString();
  return { requirements: nextReq, updatedQuestions };
}

export function computeCompletenessStatus(opts: {
  state: ArchitectState;
  hasPendingQuestions: boolean;
  hasPlan: boolean;
  planApproved: boolean;
  hasPreview: boolean;
  hasValidationErrors: boolean;
}): CompletenessStatus {
  if (
    opts.state === "GENERATING_FILES" ||
    opts.state === "INSTALLING_DEPENDENCIES" ||
    opts.state === "BUILDING_APPLICATION" ||
    opts.state === "RUNNING_TESTS"
  ) {
    return "Generation in progress";
  }
  if (opts.hasValidationErrors || opts.state === "FAILED") {
    return "Validation required";
  }
  if (opts.state === "PREVIEW_READY" && opts.hasPreview) {
    return "Preview available";
  }
  if (opts.planApproved || opts.state === "CREATING_PROJECT_PLAN") {
    return "Ready for generation";
  }
  if (opts.hasPendingQuestions || opts.state === "AWAITING_ANSWERS") {
    return "Needs clarification";
  }
  if (opts.hasPlan || opts.state === "AWAITING_APPROVAL") {
    return "Ready for project planning";
  }
  return opts.hasPreview ? "Preview available" : "Needs clarification";
}

export function buildDeterministicPlan(
  requirements: ProjectRequirements,
  existingFiles: string[]
): ProjectSpecificationPlan {
  const isMod = existingFiles.length > 0;
  const importedFiles = [
    ...requirements.selectedComponents.map((c) => c.fileName),
    ...requirements.selectedMotionTemplates.map((t) => t.fileName),
  ];
  const coreFiles = isMod
    ? Array.from(new Set(["src/App.tsx", ...importedFiles.slice(0, 3)]))
    : Array.from(
        new Set([
          "src/App.tsx",
          "src/types.ts",
          "src/data/mockData.ts",
          "src/components/Reveal.tsx",
          "src/index.css",
          ...importedFiles.slice(0, 4),
        ])
      );

  return {
    overview: `${requirements.projectName} is a ${requirements.category.toLowerCase()} designed for ${requirements.targetAudience.toLowerCase()}.`,
    problemStatement: `Users need a cohesive, responsive ${requirements.category.toLowerCase()} that fulfills: ${requirements.purpose}`,
    objectives: [
      `Deliver a polished, mobile-first ${requirements.category.toLowerCase()} experience.`,
      "Import real reusable Buildora UI components and .bld-* animation effects.",
      "Ensure clean TypeScript/JSX compilation with automated static security checks.",
    ],
    targetAudience: requirements.targetAudience,
    userRoles: requirements.userRoles.length ? requirements.userRoles : ["Visitor", "Administrator"],
    pageStructure: requirements.pages,
    featureList: requirements.features.length
      ? requirements.features
      : ["Responsive navigation & hero", "Interactive core workspace", "Search & filtering", "Validated forms"],
    frontendArchitecture: `Modular React + TypeScript + Tailwind CSS app using Buildora catalog imports (${requirements.selectedComponents.length} UI components, ${requirements.selectedAnimations.length} animations, ${requirements.selectedMotionTemplates.length} motion templates). Design mood: ${requirements.designPreferences}.`,
    backendArchitecture: requirements.backendRequirements.join("; "),
    databaseSchema: `${requirements.databasePreference} data model aligned to ${requirements.userRoles.join(", ") || "primary user"} workflows and core entities.`,
    apiEndpoints:
      requirements.category === "Portfolio" || requirements.category === "Business website"
        ? ["POST /api/contact (optional validated submission handler)"]
        : [
            "GET /api/items (list & filter records)",
            "POST /api/items (create record with validation)",
            "PATCH /api/items/[id] (update status/details)",
          ],
    authWorkflow: requirements.authRequired
      ? "Protected server-side session auth with role-based checks and safe password handling."
      : "Public browsing enabled; optional authentication can be added anytime via chat.",
    externalIntegrations: requirements.integrations.length
      ? requirements.integrations
      : ["None required initially — mock data works out of the box"],
    securityConsiderations: [
      ...requirements.securityRequirements,
      "Never embed secret API keys in client code",
      "Validate all inputs and escape user-supplied HTML",
    ],
    testingStrategy: "Automated esbuild bundle check, lucide-react import validation, TypeScript undeclared-identifier check (TS2304/TS2552), and static SAST scan.",
    deploymentRequirements: requirements.deploymentPreferences,
    recommendedComponents: requirements.selectedComponents,
    recommendedAnimations: requirements.selectedAnimations,
    recommendedMotionTemplates: requirements.selectedMotionTemplates,
    filesToWrite: coreFiles,
    isIncrementalModification: isMod,
    approved: false,
    updatedAt: new Date().toISOString(),
  };
}
