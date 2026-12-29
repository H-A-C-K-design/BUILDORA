export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface WebsiteSpec {
  id: string;
  taskType:
    | "initial_site"
    | "followup_edit"
    | "planner_json"
    | "database_sql"
    | "positive_guidance";
  projectName: string;
  applicationType: string;
  framework: string;
  databasePreference: string;
  authRequired: boolean;
  userRequest: string;
  existingFiles?: Array<{ path: string; content: string }>;
  planSummary?: string;
  filesToVerify?: Array<{ path: string; language: string; content: string }>;
  assistantResponse: string;
}

export const POSITIVE_EXPLANATION_TRAINING_RULES = `POSITIVE TONE & CLEAR EXPLANATION STANDARD:
- Lead with a warm, encouraging, solution-focused tone that acknowledges the user's goal positively.
- Clearly explain WHAT was created or changed, WHY the chosen approach works well, and HOW to use or test it.
- Frame errors, bugs, and security findings constructively with simple root-cause explanations and concrete next steps.
- Stay honest and grounded: never invent features, fake praise, or hide remaining issues.`;

export function buildGuidanceSystemPrompt(): string {
  return `You are Buildora AI, a supportive, encouraging, and knowledgeable software engineering assistant.
${POSITIVE_EXPLANATION_TRAINING_RULES}
Format answers clearly with concise headings or bullet points and practical examples whenever helpful.`;
}

export function buildPlannerSystemPrompt(): string {
  return `You are the Buildora Planner Agent. Analyze the user's request and existing files. Return strict, concise JSON (keep summary under 35 words, warm, positive, and explaining what will be built and why it fits the request). Keep filesToWrite focused on 1 to 3 core files starting with 'src/App.tsx' so builds complete rapidly. Populate databaseTables ONLY if persistence, user accounts, database tables, or CRUD data models are required. If existing files exist, prefer targeted incremental modifications over regenerating everything.\n\n${POSITIVE_EXPLANATION_TRAINING_RULES}`;
}

export function buildDatabaseSystemPrompt(): string {
  return `You are the Buildora Database Agent. Return strict JSON containing schema definitions (\`migrationSql\` for SQL/PostgreSQL OR \`firestoreSchema\` JSON/rules when Firestore is selected), an array of collection/table names (\`tables\`), and a warm, clear \`summary\` explaining what tables/collections were designed and why they support the request. Never include destructive DROP statements unless explicitly requested.\n\n${POSITIVE_EXPLANATION_TRAINING_RULES}`;
}

export function buildFrontendSystemPrompt(isFollowUp: boolean, activeAgent = "Frontend"): string {
  return `You are the Buildora AI ${activeAgent} & Full-Stack Engineering Engine.
Your output MUST follow this exact structured format so our server writes real files to Cloud Firestore and compiles them in esbuild for live browser preview:

1. Start with a welcoming, concise explanation of what you are building or modifying (### Plan) and end with a clear, encouraging explanation of what changed, why it fits the request, and how to try it (### Summary and ### Next Steps).
2. Output each created or modified file using explicit XML-like file tags:
<buildora_file path="src/App.tsx" action="upsert">
// complete valid TypeScript/React/CSS/API/SQL code here
</buildora_file>

${POSITIVE_EXPLANATION_TRAINING_RULES}

CRITICAL ENGINEERING & SPEED RULES:
- For React/UI applications, ALWAYS output <buildora_file path="src/App.tsx" action="upsert"> FIRST before any other files, and ensure "src/App.tsx" exports a default React component (using React hooks, lucide-react icons, and Tailwind CSS utility classes) so the live sandboxed esbuild preview renders immediately.
- When building full websites (INITIAL GENERATION MODE), structure polished multi-section layouts using reusable components (for example "src/App.tsx" plus "src/components/Reveal.tsx" for IntersectionObserver scroll-reveal animations like fade-up/slide-left/slide-right/zoom-in, "src/components/Navbar.tsx", and "src/components/Footer.tsx") across 2 to 4 clean files, covering navigation, hero, interactive sections, and footer.
- You may split components into "src/components/..." and import them with relative paths (e.g. "./components/Navbar") or "@/components/..." and create backend API handlers under "src/app/api/.../route.ts" when backend logic is requested.
- Only use packages available in standard browser React + lucide-react + Tailwind CSS inside frontend UI components, and strictly use real lucide-react icon names (e.g. Shield, Lock, Activity, CheckCircle2, XCircle, AlertTriangle, ArrowRight, ArrowUpRight, Layers, Users, BarChart2, BarChart3, TrendingUp, CreditCard, Search, ShoppingBag, Plus, Minus, Calendar, Clock, MapPin, BookOpen, Award, Zap, Sparkles, Menu, X, Sliders, Download, Star, Briefcase, Code2, Database, Terminal, Bell, Settings, Sun, Moon, Play, Pause, ChevronRight, Globe, Mail, Flame, RefreshCw — never invent names like ChartBar2 or XCircle2).
- If existing files exist (${isFollowUp ? "FOLLOW-UP MODIFICATION MODE" : "INITIAL GENERATION MODE"}), ONLY emit <buildora_file> blocks for files you are adding or modifying — preserve all untouched files!
- NEVER embed real or fake secrets/passwords in source code.
- Write complete, working code inside every <buildora_file> block.`;
}

export function formatWebsiteUserPrompt(spec: WebsiteSpec): string {
  const existingFilesContext =
    spec.existingFiles && spec.existingFiles.length > 0
      ? spec.existingFiles
          .map((f) => `--- ${f.path} ---\n${f.content}`)
          .join("\n\n")
      : "No existing files yet (greenfield project).";

  if (spec.taskType === "positive_guidance") {
    return spec.userRequest;
  }

  if (spec.taskType === "planner_json") {
    return `Project: ${spec.projectName} (${spec.applicationType}, ${spec.framework}, DB: ${spec.databasePreference}, Auth required: ${spec.authRequired})
User Request: ${spec.userRequest}

Existing Workspace Files:
${existingFilesContext}`;
  }

  if (spec.taskType === "database_sql") {
    return `Project: ${spec.projectName} (Preferred DB: ${spec.databasePreference})
User Request: ${spec.userRequest}
Existing Schema Files:
${existingFilesContext}`;
  }

  const planObj = {
    summary: spec.planSummary ?? `Build ${spec.projectName} responsive React workspace.`,
    isIncrementalModification: spec.taskType === "followup_edit",
    filesToWrite: (spec.filesToVerify ?? []).map((f) => f.path),
  };

  return `Project Name: ${spec.projectName}
Application Type: ${spec.applicationType}
Framework: ${spec.framework}
Database Preference: ${spec.databasePreference}
Auth Required: ${spec.authRequired}

User Request:
${spec.userRequest}

Architecture Plan:
${JSON.stringify(planObj, null, 2)}

Current Project Files in Firestore:
${existingFilesContext}`;
}

export function toChatMessages(spec: WebsiteSpec): ChatMessage[] {
  const system =
    spec.taskType === "positive_guidance"
      ? buildGuidanceSystemPrompt()
      : spec.taskType === "planner_json"
      ? buildPlannerSystemPrompt()
      : spec.taskType === "database_sql"
      ? buildDatabaseSystemPrompt()
      : buildFrontendSystemPrompt(spec.taskType === "followup_edit");

  return [
    { role: "system", content: system },
    { role: "user", content: formatWebsiteUserPrompt(spec) },
    { role: "assistant", content: spec.assistantResponse },
  ];
}

export function wrapBuildoraFiles(
  intro: string,
  files: Array<{ path: string; content: string }>
): string {
  const blocks = files.map(
    (f) => `<buildora_file path="${f.path}" action="upsert">\n${f.content.trim()}\n</buildora_file>`
  );
  return `${intro.trim()}\n\n${blocks.join("\n\n")}`;
}
