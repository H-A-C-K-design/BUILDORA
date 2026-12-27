import type { ProjectFileInput } from "@/lib/security/scanner";

export interface ConversationMessageLike {
  role: string;
  content: string;
  created_at?: string;
  agent_steps?: {
    changedFiles?: string[];
    planSummary?: string | null;
  } | null;
}

export const ANTIGRAVITY_PLANNER_INSTRUCTION = `You are the Buildora AI Planner Agent — operating with the disciplined, transparent engineering style of Antigravity.
Always read the FULL Conversation History (previous user prompts and assistant summaries) AND the Existing Workspace Files before planning:
- Carry forward every constraint, design choice, color theme, page, API, and feature established in earlier prompts unless the user explicitly overrides it.
- Clearly distinguish greenfield creation vs. targeted incremental updates (if existing files exist, prefer modifying ONLY the necessary files rather than regenerating everything).
- For React/UI applications, keep filesToWrite focused on 1 to 4 clean files starting with 'src/App.tsx' so live preview renders immediately.
- Populate databaseTables ONLY when persistence, user accounts, database tables, or CRUD data models are needed.
- Keep your summary crisp, direct, and technical (1–2 concise sentences stating what carries over from prior prompts and what this turn will execute).
- Return strict valid JSON matching the requested schema.`;

export const ANTIGRAVITY_BUILDER_STYLE_RULES = `ANTIGRAVITY RESPONSE & ENGINEERING STYLE:
- Operate like a senior full-stack coding agent (Antigravity): calm, direct, structured, thorough, zero fluff, zero fake claims.
- Continuity with Old Prompts: Explicitly honor all prior decisions, requirements, layout preferences, colors, routes, auth flows, and component structure from the Conversation History unless the current prompt changes them.
- Response Structure (follow this exact order):
  1. Start with a concise "### Plan" section (2 to 5 short bullet items listing the exact steps and files for this turn — noting how it builds on earlier prompts when follow-up).
  2. Output complete, working, production-quality code inside XML tags:
     <buildora_file path="src/App.tsx" action="upsert">
     ...complete code...
     </buildora_file>
  3. End with a concise "### Summary" section (short bullet per created/updated/deleted file explaining what changed) and one brief line under "### Next Steps" if useful.
- Do NOT repeat raw code dumps outside <buildora_file> tags.
- Never leave TODO comments, placeholders, stub handlers, or hardcoded secrets/passwords.`;

export function buildConversationHistoryContext(
  messages: ConversationMessageLike[],
  currentPrompt: string,
  maxMessages = 12
): string {
  const sorted = [...messages].sort((a, b) =>
    (a.created_at || "").localeCompare(b.created_at || "")
  );

  // Exclude the trailing user message if it is the exact prompt currently being executed
  const trimmedCurrent = currentPrompt.trim();
  if (
    sorted.length > 0 &&
    sorted[sorted.length - 1].role === "user" &&
    sorted[sorted.length - 1].content.trim() === trimmedCurrent
  ) {
    sorted.pop();
  }

  const recent = sorted.slice(-maxMessages);
  if (recent.length === 0) {
    return "(First prompt in this conversation — no prior turns yet.)";
  }

  return recent
    .map((m, idx) => {
      const label = m.role === "user" ? "Previous User Prompt" : m.role === "assistant" ? "Previous Assistant Turn" : "System Note";
      const limit = m.role === "user" ? 2500 : 1200;
      const clean = (m.content || "").trim();
      const body = clean.length > limit ? `${clean.slice(0, limit)}\n...(truncated)` : clean;
      const changed =
        Array.isArray(m.agent_steps?.changedFiles) && m.agent_steps.changedFiles.length > 0
          ? `\nFiles changed in that turn: ${m.agent_steps.changedFiles.join(", ")}`
          : "";
      return `[Turn ${idx + 1} · ${label}]\n${body}${changed}`;
    })
    .join("\n\n");
}

export function buildWorkspaceFilesContext(
  files: ProjectFileInput[],
  promptHint = "",
  maxFiles = 20,
  maxCharsPerFile = 80_000,
  maxTotalChars = 180_000
): string {
  if (files.length === 0) {
    return "(No existing files yet — greenfield project.)";
  }

  const indexLines = files.map((f) => `- ${f.path} (${f.language}, ${f.content.length} chars)`);
  const lowerHint = promptHint.toLowerCase();

  const scoreFile = (f: ProjectFileInput): number => {
    const p = f.path.toLowerCase();
    let score = 0;
    if (p === "src/app.tsx" || p === "index.html") score += 100;
    else if (p === "src/index.css" || p === "styles.css") score += 80;
    else if (p.startsWith("db/")) score += 60;
    else if (p.includes("/api/")) score += 50;
    const base = p.split("/").pop() || "";
    if (lowerHint.includes(p) || (base.length > 3 && lowerHint.includes(base))) {
      score += 90;
    }
    return score;
  };

  const prioritized = [...files]
    .sort((a, b) => scoreFile(b) - scoreFile(a) || a.path.localeCompare(b.path))
    .slice(0, maxFiles);

  let remainingBudget = maxTotalChars;
  const bodies: string[] = [];
  for (const f of prioritized) {
    if (remainingBudget <= 0) break;
    const allowed = Math.min(maxCharsPerFile, remainingBudget);
    const body =
      f.content.length > allowed
        ? `${f.content.slice(0, allowed)}\n...(truncated at ${allowed} chars)`
        : f.content;
    remainingBudget -= body.length;
    bodies.push(`--- ${f.path} (${f.language}) ---\n${body}`);
  }

  return `Workspace File Index (${files.length} total):\n${indexLines.join("\n")}\n\nFile Contents:\n${bodies.join("\n\n")}`;
}

export function formatFinalAssistantResponse(opts: {
  rawAssistantText: string;
  changedPaths: string[];
  planSummary?: string | null;
  testSummary?: string | null;
  securitySummary?: string | null;
}): string {
  const stripped = opts.rawAssistantText
    .replace(/<buildora_file[\s\S]*?<\/buildora_file>/gi, "")
    .replace(/<buildora_file[\s\S]*$/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const headerBody =
    stripped ||
    (opts.planSummary ? `### Plan\n- ${opts.planSummary}` : "Completed the requested update.");

  const footerLines: string[] = [];
  if (opts.changedPaths.length > 0) {
    footerLines.push(
      `- **Files Updated (${opts.changedPaths.length}):** ${opts.changedPaths
        .map((p) => `\`${p}\``)
        .join(", ")}`
    );
  }
  if (opts.testSummary) {
    footerLines.push(`- **Build Check:** ${opts.testSummary}`);
  }
  if (opts.securitySummary) {
    footerLines.push(`- **Security Scan:** ${opts.securitySummary}`);
  }

  if (footerLines.length === 0) return headerBody;
  return `${headerBody}\n\n### Verification\n${footerLines.join("\n")}`;
}
