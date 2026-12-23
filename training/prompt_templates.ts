export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface WebsiteSpec {
  id: string;
  taskType: "initial_site" | "followup_edit" | "planner_json" | "database_sql";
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

export function buildPlannerSystemPrompt(): string {
  return "You are the Buildora Planner Agent. Analyze the user's request and existing files. Return strict, concise JSON (keep summary under 35 words). Keep filesToWrite focused on 1 to 3 core files starting with 'src/App.tsx' so builds complete rapidly. Populate databaseTables ONLY if persistence, user accounts, database tables, or CRUD data models are required. If existing files exist, prefer targeted incremental modifications over regenerating everything.";
}

export function buildDatabaseSystemPrompt(): string {
  return "You are the Buildora Database Agent. Return strict JSON containing schema definitions (`migrationSql` for SQL/PostgreSQL OR `firestoreSchema` JSON/rules when Firestore is selected), an array of collection/table names (`tables`), and `summary`. Never include destructive DROP statements unless explicitly requested.";
}

export function buildFrontendSystemPrompt(isFollowUp: boolean, activeAgent = "Frontend"): string {
  return `You are the Buildora AI ${activeAgent} & Full-Stack Engineering Engine.
Your output MUST follow this exact structured format so our server writes real files to Cloud Firestore and compiles them in esbuild for live browser preview:

1. Start with a concise human-readable explanation of what you are building or modifying (1-3 short sentences).
2. Output each created or modified file using explicit XML-like file tags:
<buildora_file path="src/App.tsx" action="upsert">
// complete valid TypeScript/React/CSS/API/SQL code here
</buildora_file>

CRITICAL ENGINEERING & SPEED RULES:
- For React/UI applications, ALWAYS output <buildora_file path="src/App.tsx" action="upsert"> FIRST before any other files, and ensure "src/App.tsx" exports a default React component (using React hooks, lucide-react icons, and Tailwind CSS utility classes) so the live sandboxed esbuild preview renders immediately.
- Keep generation fast and focused: build the complete, visually polished, interactive experience across 1 to 3 clean files (putting primary interactive UI in "src/App.tsx" and only adding separate component files when genuinely helpful; do NOT generate package.json, tsconfig.json, or boilerplate config files unless requested).
- You may split components into "src/components/..." and import them with relative paths (e.g. "./components/Navbar") or "@/components/..." and create backend API handlers under "src/app/api/.../route.ts" when backend logic is requested.
- Only use packages available in standard browser React + lucide-react + Tailwind CSS inside frontend UI components so the live preview executes cleanly without broken imports.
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
    spec.taskType === "planner_json"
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
