import { getAdminDb } from "@/lib/firebase/admin";
import {
  createProjectVersionSnapshot,
  deleteProjectFile,
  getOwnedProject,
  listProjectFiles,
  nowIso,
  recordAiUsage,
  upsertProjectFile,
} from "@/lib/db/firestore-store";
import {
  runTextModel,
  streamTextModel,
  type MultimodalAttachment,
} from "@/lib/ai/client";
import { isHybridMixModel } from "@/lib/ai/models";
import { bundleProjectPreview, repairLucideImports } from "@/lib/preview/bundler";
import {
  computeOverallRisk,
  redactSecretsInText,
  runStaticSecurityScan,
  type ProjectFileInput,
  type SecurityFindingDraft,
} from "@/lib/security/scanner";
import { detectLanguageFromPath } from "@/lib/projects/templates";
import { sanitizeRelativeProjectPath } from "@/lib/security/paths";

export type AgentName =
  | "Planner"
  | "Frontend"
  | "Backend"
  | "Database"
  | "Testing"
  | "Security";

export interface GeneratedFileChange {
  path: string;
  language?: string;
  content: string;
  action: "upsert" | "delete";
}

export interface AgentStreamEvent {
  type:
    | "agent.status"
    | "model.switched"
    | "plan.ready"
    | "token"
    | "file.updated"
    | "version.created"
    | "test.result"
    | "security.result"
    | "done"
    | "error";
  data: Record<string, unknown>;
}

function withTimeoutSignal(
  parentSignal: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Mix GPU draft timed out")), timeoutMs);
  const onParentAbort = () => controller.abort(parentSignal?.reason);
  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort(parentSignal.reason);
    } else {
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
    }
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      parentSignal?.removeEventListener("abort", onParentAbort);
    },
  };
}

function sanitizeJsonControlChars(input: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString) {
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const attempts = [candidate];
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start !== -1 && end > start) {
    attempts.push(candidate.slice(start, end + 1));
  }
  for (const snippet of attempts) {
    try {
      return JSON.parse(snippet) as Record<string, unknown>;
    } catch {
      try {
        return JSON.parse(sanitizeJsonControlChars(snippet)) as Record<string, unknown>;
      } catch {
        // try next snippet
      }
    }
  }
  throw new Error("Model output did not contain valid JSON.");
}

async function recordAgentTask(opts: {
  projectId: string;
  projectName: string;
  userId: string;
  conversationId: string | null;
  agentName: AgentName;
  status: "running" | "completed" | "failed";
  summary: string;
  output?: Record<string, unknown>;
  errorMessage?: string;
  durationMs?: number;
  existingTaskId?: string;
}): Promise<string> {
  const db = getAdminDb();
  const ts = nowIso();
  if (opts.existingTaskId) {
    await db
      .collection("agent_tasks")
      .doc(opts.existingTaskId)
      .update({
        status: opts.status,
        summary: opts.summary,
        output: opts.output ?? {},
        error_message: opts.errorMessage ?? null,
        duration_ms: opts.durationMs ?? null,
        completed_at: opts.status === "completed" || opts.status === "failed" ? ts : null,
      });
    return opts.existingTaskId;
  }

  const ref = await db.collection("agent_tasks").add({
    project_id: opts.projectId,
    project_name: opts.projectName,
    user_id: opts.userId,
    conversation_id: opts.conversationId,
    agent_name: opts.agentName,
    status: opts.status,
    summary: opts.summary,
    output: opts.output ?? {},
    error_message: opts.errorMessage ?? null,
    duration_ms: opts.durationMs ?? null,
    created_at: ts,
    completed_at: opts.status === "completed" || opts.status === "failed" ? ts : null,
  });
  return ref.id;
}

/**
 * Orchestrates the 6 Buildora Specialized Agents against Cloud Firestore persistence:
 * Planner -> Database -> Backend -> Frontend (streaming) -> Testing -> Security.
 */
export async function* orchestrateBuildWorkflow(opts: {
  userId: string;
  projectId: string;
  conversationId: string;
  prompt: string;
  requestedModel?: string | null;
  allowFailover?: boolean;
  attachments?: MultimodalAttachment[];
  previousInteractionId?: string | null;
  onlyAgent?: AgentName;
  signal?: AbortSignal;
}): AsyncGenerator<AgentStreamEvent> {
  const db = getAdminDb();
  const project = await getOwnedProject(opts.projectId, opts.userId);
  if (!project) {
    throw new Error("Project not found.");
  }

  const existingFilesRaw = await listProjectFiles(opts.projectId, opts.userId);
  const existingFiles: ProjectFileInput[] = existingFilesRaw.map((f) => ({
    path: f.path,
    language: f.language,
    content: f.content,
  }));
  const isFollowUp = existingFiles.length > 0;
  const existingFilesContext =
    existingFiles.length === 0
      ? "(No existing files yet — greenfield project.)"
      : existingFiles
          .slice(0, 24)
          .map((f) => `--- ${f.path} (${f.language}) ---\n${f.content.slice(0, 6000)}`)
          .join("\n\n");
  const rawRequestedModel = (opts.requestedModel || project.preferred_model || "").trim();
  const isHybridMix = isHybridMixModel(rawRequestedModel);
  let activeModel = isHybridMix ? "gemini-3.5-flash-lite" : rawRequestedModel;
  let totalTokensUsed = 0;
  let finalModelUsed = activeModel;
  let nextInteractionId: string | null = opts.previousInteractionId ?? null;
  let finalAssistantSummary = "Build cycle completed.";
  let finalChangedPaths: string[] = [];

  // STEP 1: PLANNER AGENT
  let plan: Record<string, unknown> = {};
  if (!opts.onlyAgent || opts.onlyAgent === "Planner") {
    const t0 = Date.now();
    const taskId = await recordAgentTask({
      projectId: opts.projectId,
      projectName: project.name,
      userId: opts.userId,
      conversationId: opts.conversationId,
      agentName: "Planner",
      status: "running",
      summary: "Analyzing requirements and planning architecture...",
    });
    yield {
      type: "agent.status",
      data: {
        agent: "Planner",
        status: "running",
        summary: "Analyzing requirements and planning architecture...",
      },
    };

    try {
      const plannerResp = await runTextModel({
        userId: opts.userId,
        requestedModel: activeModel,
        systemInstruction:
          "You are the Buildora Planner Agent. Analyze the user's request and existing files. Return strict, concise JSON (keep summary under 35 words). Keep filesToWrite focused on 1 to 3 core files starting with 'src/App.tsx' so builds complete rapidly. Populate databaseTables ONLY if persistence, user accounts, database tables, or CRUD data models are required. If existing files exist, prefer targeted incremental modifications over regenerating everything.",
        prompt: `Project: ${project.name} (${project.application_type}, ${project.framework}, DB: ${project.database_preference}, Auth required: ${project.auth_required})
User Request: ${opts.prompt}

Existing Workspace Files:
${existingFilesContext}`,
        attachments: opts.attachments,
        jsonSchema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            isIncrementalModification: { type: "boolean" },
            pages: { type: "array", items: { type: "string" } },
            apis: { type: "array", items: { type: "string" } },
            databaseTables: { type: "array", items: { type: "string" } },
            dependencies: { type: "array", items: { type: "string" } },
            filesToWrite: { type: "array", items: { type: "string" } },
          },
          required: [
            "summary",
            "isIncrementalModification",
            "pages",
            "apis",
            "databaseTables",
            "filesToWrite",
          ],
        },
        allowFailover: opts.allowFailover,
        signal: opts.signal,
      });

      totalTokensUsed += plannerResp.totalTokens;
      activeModel = plannerResp.modelUsed;
      finalModelUsed = plannerResp.modelUsed;
      plan = extractJsonObject(plannerResp.text);

      if (plannerResp.switchedFrom) {
        yield {
          type: "model.switched",
          data: {
            from: plannerResp.switchedFrom,
            to: plannerResp.modelUsed,
            reason: plannerResp.switchReason ?? "Primary model failed; auto-switched.",
            agent: "Planner",
          },
        };
      }

      await recordAiUsage({
        userId: opts.userId,
        projectId: opts.projectId,
        actionType: "agent_planner",
        model: plannerResp.modelUsed,
        promptTokens: plannerResp.promptTokens,
        completionTokens: plannerResp.completionTokens,
        totalTokens: plannerResp.totalTokens,
      });

      await recordAgentTask({
        projectId: opts.projectId,
        projectName: project.name,
        userId: opts.userId,
        conversationId: opts.conversationId,
        agentName: "Planner",
        status: "completed",
        summary: String(plan.summary ?? "Architecture plan ready"),
        output: plan,
        durationMs: Date.now() - t0,
        existingTaskId: taskId,
      });

      yield {
        type: "agent.status",
        data: {
          agent: "Planner",
          status: "completed",
          summary: String(plan.summary ?? "Architecture plan ready"),
          plan,
        },
      };
      yield { type: "plan.ready", data: { plan } };
      if (opts.onlyAgent === "Planner") {
        yield { type: "done", data: { summary: plan.summary, plan } };
        return;
      }
    } catch (err) {
      await recordAgentTask({
        projectId: opts.projectId,
        projectName: project.name,
        userId: opts.userId,
        conversationId: opts.conversationId,
        agentName: "Planner",
        status: "failed",
        summary: "Planner agent failed",
        errorMessage: err instanceof Error ? err.message : "Planner error",
        durationMs: Date.now() - t0,
        existingTaskId: taskId,
      });
      throw err;
    }
  }

  // STEP 2: DATABASE AGENT
  const needsDatabaseWork =
    opts.onlyAgent === "Database" ||
    (!opts.onlyAgent &&
      ((Array.isArray(plan.databaseTables) && plan.databaseTables.length > 0) ||
        /database|firestore|sql|table|collection|schema|auth|login|register|user|student|postgres|supabase|firebase/i.test(
          opts.prompt
        )));

  let generatedSchemaText = "";
  if (needsDatabaseWork) {
    const t0 = Date.now();
    const taskId = await recordAgentTask({
      projectId: opts.projectId,
      projectName: project.name,
      userId: opts.userId,
      conversationId: opts.conversationId,
      agentName: "Database",
      status: "running",
      summary: "Designing database collections, schemas, relationships, and rules...",
    });
    yield {
      type: "agent.status",
      data: {
        agent: "Database",
        status: "running",
        summary: "Designing database collections, schemas, relationships, and rules...",
      },
    };

    try {
      const dbResp = await runTextModel({
        userId: opts.userId,
        requestedModel: activeModel,
        systemInstruction:
          "You are the Buildora Database Agent. Return strict JSON containing schema definitions (`migrationSql` for SQL/PostgreSQL OR `firestoreSchema` JSON/rules when Firestore is selected), an array of collection/table names (`tables`), and `summary`. Never include destructive DROP statements unless explicitly requested.",
        prompt: `Project: ${project.name} (Preferred DB: ${project.database_preference})
User Request: ${opts.prompt}
Planned Collections/Tables: ${JSON.stringify(plan.databaseTables ?? [])}
Existing Schema Files:
${
  existingFiles
    .filter((f) => f.path.endsWith(".sql") || f.path.endsWith(".rules"))
    .map((f) => `${f.path}:\n${f.content}`)
    .join("\n\n") || "None"
}`,
        jsonSchema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            tables: { type: "array", items: { type: "string" } },
            migrationSql: { type: "string" },
          },
          required: ["summary", "tables", "migrationSql"],
        },
        allowFailover: opts.allowFailover,
        signal: opts.signal,
      });

      totalTokensUsed += dbResp.totalTokens;
      activeModel = dbResp.modelUsed;
      finalModelUsed = dbResp.modelUsed;
      let dbJson: Record<string, unknown>;
      try {
        dbJson = extractJsonObject(dbResp.text);
      } catch {
        if (opts.onlyAgent === "Database") {
          throw new Error("Database agent returned invalid JSON schema.");
        }
        const cleanedSql = dbResp.text
          .replace(/^```[a-zA-Z]*\r?\n/, "")
          .replace(/\r?\n```$/, "")
          .trim();
        dbJson = {
          summary: "Generated database schema",
          tables: [],
          migrationSql: cleanedSql,
        };
      }

      if (dbResp.switchedFrom) {
        yield {
          type: "model.switched",
          data: {
            from: dbResp.switchedFrom,
            to: dbResp.modelUsed,
            reason: dbResp.switchReason ?? "Primary model failed; auto-switched.",
            agent: "Database",
          },
        };
      }
      generatedSchemaText = String(dbJson.migrationSql ?? "");

      if (generatedSchemaText.trim()) {
        const schemaPath =
          project.database_preference.toLowerCase().includes("firestore") ||
          project.database_preference.toLowerCase().includes("firebase")
            ? "db/firestore-schema.sql"
            : "db/schema.sql";
        await upsertProjectFile({
          projectId: opts.projectId,
          userId: opts.userId,
          path: schemaPath,
          language: "sql",
          content: generatedSchemaText,
        });
        yield {
          type: "file.updated",
          data: { path: schemaPath, language: "sql", action: "upsert" },
        };

        // Stage proposed migration on linked database connections
        const connsSnap = await db
          .collection("database_connections")
          .where("project_id", "==", opts.projectId)
          .get();
        for (const cDoc of connsSnap.docs) {
          if (cDoc.data().user_id !== opts.userId) continue;
          const existingMigs = (cDoc.data().proposed_migrations as unknown[]) || [];
          await cDoc.ref.update({
            proposed_migrations: [
              ...existingMigs,
              {
                id: `mig_${Date.now()}`,
                createdAt: nowIso(),
                summary: String(dbJson.summary ?? "Schema migration proposal"),
                sql: generatedSchemaText,
                applied: false,
              },
            ],
            updated_at: nowIso(),
          });
        }
      }

      await recordAiUsage({
        userId: opts.userId,
        projectId: opts.projectId,
        actionType: "agent_database",
        model: dbResp.modelUsed,
        promptTokens: dbResp.promptTokens,
        completionTokens: dbResp.completionTokens,
        totalTokens: dbResp.totalTokens,
      });

      await recordAgentTask({
        projectId: opts.projectId,
        projectName: project.name,
        userId: opts.userId,
        conversationId: opts.conversationId,
        agentName: "Database",
        status: "completed",
        summary: String(dbJson.summary ?? "Database schema generated"),
        output: dbJson,
        durationMs: Date.now() - t0,
        existingTaskId: taskId,
      });

      yield {
        type: "agent.status",
        data: {
          agent: "Database",
          status: "completed",
          summary: String(dbJson.summary ?? "Database schema generated"),
          output: dbJson,
        },
      };

      if (opts.onlyAgent === "Database") {
        yield { type: "done", data: { summary: dbJson.summary, db: dbJson } };
        return;
      }
    } catch (err) {
      await recordAgentTask({
        projectId: opts.projectId,
        projectName: project.name,
        userId: opts.userId,
        conversationId: opts.conversationId,
        agentName: "Database",
        status: "failed",
        summary: "Database agent failed",
        errorMessage: err instanceof Error ? err.message : "Database agent error",
        durationMs: Date.now() - t0,
        existingTaskId: taskId,
      });
      throw err;
    }
  }

  // STEP 3 & 4: BACKEND + FRONTEND STREAMING GENERATION
  if (!opts.onlyAgent || opts.onlyAgent === "Frontend" || opts.onlyAgent === "Backend") {
    const activeAgent: AgentName = opts.onlyAgent === "Backend" ? "Backend" : "Frontend";
    const t0 = Date.now();

    const backendTaskId =
      !opts.onlyAgent || opts.onlyAgent === "Backend"
        ? await recordAgentTask({
            projectId: opts.projectId,
            projectName: project.name,
            userId: opts.userId,
            conversationId: opts.conversationId,
            agentName: "Backend",
            status: "running",
            summary: "Generating API handlers and service logic...",
          })
        : null;

    if (backendTaskId) {
      yield {
        type: "agent.status",
        data: {
          agent: "Backend",
          status: "running",
          summary: "Generating API handlers and service logic...",
        },
      };
    }

    const frontendTaskId =
      !opts.onlyAgent || opts.onlyAgent === "Frontend"
        ? await recordAgentTask({
            projectId: opts.projectId,
            projectName: project.name,
            userId: opts.userId,
            conversationId: opts.conversationId,
            agentName: "Frontend",
            status: "running",
            summary: isFollowUp
              ? "Applying targeted incremental edits to existing project..."
              : "Building responsive UI components and application logic...",
          })
        : null;

    if (frontendTaskId) {
      yield {
        type: "agent.status",
        data: {
          agent: "Frontend",
          status: "running",
          summary: isFollowUp
            ? "Applying targeted incremental edits to existing project..."
            : "Building responsive UI components and application logic...",
        },
      };
    }

    const systemPrompt = `You are the Buildora AI ${activeAgent} & Full-Stack Engineering Engine.
Your output MUST follow this exact structured format so our server writes real files to Cloud Firestore and compiles them in esbuild for live browser preview:

1. Start with a concise human-readable explanation of what you are building or modifying (1-3 short sentences).
2. Output each created or modified file using explicit XML-like file tags:
<buildora_file path="src/App.tsx" action="upsert">
// complete valid TypeScript/React/CSS/API/SQL code here
</buildora_file>

CRITICAL ENGINEERING & SPEED RULES:
- For React/UI applications, ALWAYS output <buildora_file path="src/App.tsx" action="upsert"> FIRST before any other files, and ensure "src/App.tsx" exports a default React component (using React hooks, lucide-react icons, and Tailwind CSS utility classes) so the live sandboxed esbuild preview renders immediately.
- When building full websites (INITIAL GENERATION MODE), structure polished multi-section layouts using reusable components (for example "src/App.tsx" plus "src/components/Reveal.tsx" for IntersectionObserver scroll-reveal animations like fade-up/slide-left/slide-right/zoom-in, "src/components/Navbar.tsx", and "src/components/Footer.tsx") across 2 to 4 clean files, covering navigation, hero, interactive sections, and footer.
- You may split components into "src/components/..." and import them with relative paths (e.g. "./components/Navbar") or "@/components/..." and create backend API handlers under "src/app/api/.../route.ts" when backend logic is requested.
- Only use packages available in standard browser React + lucide-react + Tailwind CSS inside frontend UI components, and strictly use real lucide-react icon names (e.g. Shield, Lock, Activity, CheckCircle2, XCircle, AlertTriangle, ArrowRight, ArrowUpRight, Layers, Users, BarChart2, BarChart3, TrendingUp, CreditCard, Search, ShoppingBag, Plus, Minus, Calendar, Clock, MapPin, BookOpen, Award, Zap, Sparkles, Menu, X, Sliders, Download, Star, Briefcase, Code2, Database, Terminal, Bell, Settings, Sun, Moon, Play, Pause, ChevronRight, Globe, Mail, Flame, RefreshCw — never invent names like ChartBar2 or XCircle2).
- If existing files exist (${isFollowUp ? "FOLLOW-UP MODIFICATION MODE" : "INITIAL GENERATION MODE"}), ONLY emit <buildora_file> blocks for files you are adding or modifying — preserve all untouched files!
- NEVER embed real or fake secrets/passwords in source code.
- Write complete, working code inside every <buildora_file> block.`;

    let localMixDraft = "";
    let usedLocalMixDraft = false;
    if (isHybridMix) {
      yield {
        type: "agent.status",
        data: {
          agent: activeAgent,
          status: "running",
          summary: "Mix Mode (1/2): Drafting webpage layout & reveal styles with Local GPU LLM...",
        },
      };
      const mixSignal = withTimeoutSignal(opts.signal, 15_000);
      try {
        const draftResp = await runTextModel({
          userId: opts.userId,
          requestedModel: "buildora-web-1.5b-local",
          systemInstruction:
            "You are the Buildora Local Website Concept Designer. Produce a concise visual layout, color palette, typography hierarchy, section plan, and CSS/IntersectionObserver scroll-reveal animation blueprint (fade-up, staggered cards, parallax/slide reveals) in under 450 words. No preamble.",
          prompt: `Webpage Request: ${opts.prompt}\nApplication: ${project.name} (${project.application_type})\nPlanned Pages: ${JSON.stringify(plan.pages ?? [])}`,
          allowFailover: false,
          signal: mixSignal.signal,
          skipAutoSpawn: true,
        });
        if (draftResp.text.trim()) {
          localMixDraft = draftResp.text.trim().slice(0, 3500);
          usedLocalMixDraft = true;
          totalTokensUsed += draftResp.totalTokens;
          await recordAiUsage({
            userId: opts.userId,
            projectId: opts.projectId,
            actionType: "agent_mix_local_draft",
            model: draftResp.modelUsed,
            promptTokens: draftResp.promptTokens,
            completionTokens: draftResp.completionTokens,
            totalTokens: draftResp.totalTokens,
          });
        }
      } catch {
        // If local GPU or tunnel is unavailable/busy, synthesize cleanly using Gemini API key alone.
      } finally {
        mixSignal.cleanup();
      }
      yield {
        type: "agent.status",
        data: {
          agent: activeAgent,
          status: "running",
          summary: usedLocalMixDraft
            ? "Mix Mode (2/2): Local GPU draft ready — Gemini API synthesizing full webpage..."
            : "Mix Mode: Synthesizing full webpage with Gemini API key...",
        },
      };
    }

    const fullUserPrompt = `Project Name: ${project.name}
Application Type: ${project.application_type}
Framework: ${project.framework}
Database Preference: ${project.database_preference}
Auth Required: ${project.auth_required}

User Request:
${opts.prompt}

Architecture Plan:
${JSON.stringify(plan, null, 2)}

${generatedSchemaText ? `Generated Schema:\n${generatedSchemaText}\n` : ""}${
      localMixDraft
        ? `\nLocal GPU Website Concept Draft (combine these visual ideas with clean React/TypeScript, Tailwind CSS, and IntersectionObserver scroll-reveal animations):\n${localMixDraft}\n`
        : ""
    }

Current Project Files in Firestore:
${existingFilesContext}`;

    let fullAssistantResponse = "";
    const changedFiles: GeneratedFileChange[] = [];
    const savedPathsThisTurn = new Set<string>();
    let liveScanCursor = 0;

    const persistParsedEntry = async (entry: {
      path: string;
      action: "upsert" | "delete";
      content: string;
    }): Promise<GeneratedFileChange | null> => {
      let filePath: string;
      try {
        filePath = sanitizeRelativeProjectPath(entry.path);
      } catch {
        return null;
      }
      if (savedPathsThisTurn.has(filePath)) {
        return null;
      }
      const action = entry.action;
      const content =
        action === "upsert" && /\.(tsx|ts|jsx|js)$/i.test(filePath)
          ? repairLucideImports(entry.content).code
          : entry.content;

      if (action === "delete") {
        await deleteProjectFile(opts.projectId, filePath);
      } else {
        await upsertProjectFile({
          projectId: opts.projectId,
          userId: opts.userId,
          path: filePath,
          language: detectLanguageFromPath(filePath),
          content,
        });
      }

      savedPathsThisTurn.add(filePath);
      const change: GeneratedFileChange = {
        path: filePath,
        language: detectLanguageFromPath(filePath),
        content,
        action,
      };
      changedFiles.push(change);
      return change;
    };

    try {
      for await (const chunk of streamTextModel({
        userId: opts.userId,
        requestedModel: activeModel,
        systemInstruction: systemPrompt,
        prompt: fullUserPrompt,
        attachments: opts.attachments,
        previousInteractionId: opts.previousInteractionId,
        allowFailover: opts.allowFailover,
        signal: opts.signal,
      })) {
        if (chunk.type === "delta") {
          yield { type: "token", data: { text: chunk.text } };
          fullAssistantResponse += chunk.text;

          // Incrementally flush completed </buildora_file> blocks to Firestore while streaming
          // so entry files like src/App.tsx survive timeouts and appear live in preview.
          const slice = fullAssistantResponse.slice(liveScanCursor);
          const closedTagRe = /<buildora_file\b([^>]*)>([\s\S]*?)<\/buildora_file>/gi;
          let closedMatch: RegExpExecArray | null;
          let lastConsumedEnd = 0;
          while ((closedMatch = closedTagRe.exec(slice)) !== null) {
            lastConsumedEnd = closedMatch.index + closedMatch[0].length;
            const attrs = closedMatch[1] ?? "";
            const pathAttr = attrs.match(/\bpath\s*=\s*["']([^"']+)["']/i)?.[1];
            if (!pathAttr) continue;
            const actionAttr = attrs.match(/\baction\s*=\s*["']([^"']+)["']/i)?.[1];
            const action = (actionAttr?.toLowerCase() === "delete" ? "delete" : "upsert") as
              | "upsert"
              | "delete";
            let content = (closedMatch[2] ?? "").replace(/^\r?\n/, "").replace(/\r?\n$/, "");
            const fenceMatch = content.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
            if (fenceMatch) content = fenceMatch[1];
            const saved = await persistParsedEntry({ path: pathAttr, action, content });
            if (saved) {
              yield {
                type: "file.updated",
                data: {
                  path: saved.path,
                  language: saved.language,
                  action: saved.action,
                },
              };
            }
          }
          if (lastConsumedEnd > 0) {
            liveScanCursor += lastConsumedEnd;
          }
        } else if (chunk.type === "completed") {
          fullAssistantResponse = chunk.fullText;
          nextInteractionId = chunk.interactionId;
          activeModel = chunk.modelUsed;
          finalModelUsed = isHybridMix
            ? usedLocalMixDraft
              ? `mix:local-llm+${chunk.modelUsed}`
              : `mix:${chunk.modelUsed}`
            : chunk.modelUsed;
          totalTokensUsed += chunk.totalTokens;

          if (chunk.switchedFrom) {
            yield {
              type: "model.switched",
              data: {
                from: chunk.switchedFrom,
                to: chunk.modelUsed,
                reason: chunk.switchReason ?? "Primary model failed; auto-switched.",
                agent: activeAgent,
              },
            };
          }

          await recordAiUsage({
            userId: opts.userId,
            projectId: opts.projectId,
            actionType: `agent_${activeAgent.toLowerCase()}`,
            model: chunk.modelUsed,
            promptTokens: chunk.promptTokens,
            completionTokens: chunk.completionTokens,
            totalTokens: chunk.totalTokens,
          });
        }
      }

      const parsedEntries: Array<{ path: string; action: "upsert" | "delete"; content: string }> = [];

      // 1) Primary parser: <buildora_file ...> tags supporting arbitrary attribute order and EOF close
      const tagRegex =
        /<buildora_file\b([^>]*)>([\s\S]*?)(?:<\/buildora_file>|(?=<buildora_file\b)|$)/gi;
      let match: RegExpExecArray | null;
      while ((match = tagRegex.exec(fullAssistantResponse)) !== null) {
        const attrs = match[1] ?? "";
        const pathAttr = attrs.match(/\bpath\s*=\s*["']([^"']+)["']/i)?.[1];
        if (!pathAttr) continue;
        const actionAttr = attrs.match(/\baction\s*=\s*["']([^"']+)["']/i)?.[1];
        const action = (actionAttr?.toLowerCase() === "delete" ? "delete" : "upsert") as
          | "upsert"
          | "delete";
        let content = (match[2] ?? "").replace(/^\r?\n/, "").replace(/\r?\n$/, "");
        const fenceMatch = content.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
        if (fenceMatch) content = fenceMatch[1];
        parsedEntries.push({ path: pathAttr, action, content });
      }

      // 2) Fallback parser: markdown headings/labels followed by fenced code blocks
      if (parsedEntries.length === 0) {
        const mdBlockRegex =
          /(?:^|\n)(?:#{1,4}\s*|`|\*\*)([A-Za-z0-9_./-]+\.(?:tsx|ts|jsx|js|css|html|json|sql|py))\b[`*:\s]*\r?\n```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```/g;
        let mdMatch: RegExpExecArray | null;
        while ((mdMatch = mdBlockRegex.exec(fullAssistantResponse)) !== null) {
          parsedEntries.push({
            path: mdMatch[1],
            action: "upsert",
            content: mdMatch[2],
          });
        }
      }

      for (const entry of parsedEntries) {
        const saved = await persistParsedEntry(entry);
        if (!saved) continue;
        yield {
          type: "file.updated",
          data: {
            path: saved.path,
            language: saved.language,
            action: saved.action,
          },
        };
      }

      if (backendTaskId) {
        await recordAgentTask({
          projectId: opts.projectId,
          projectName: project.name,
          userId: opts.userId,
          conversationId: opts.conversationId,
          agentName: "Backend",
          status: "completed",
          summary: `Processed backend & API contracts (${changedFiles.filter((f) => f.path.includes("api")).length} API files).`,
          output: {
            changedApiFiles: changedFiles
              .filter((f) => f.path.includes("api"))
              .map((f) => f.path),
          },
          durationMs: Date.now() - t0,
          existingTaskId: backendTaskId,
        });
        yield {
          type: "agent.status",
          data: { agent: "Backend", status: "completed", summary: "Backend handlers processed." },
        };
      }

      if (frontendTaskId) {
        await recordAgentTask({
          projectId: opts.projectId,
          projectName: project.name,
          userId: opts.userId,
          conversationId: opts.conversationId,
          agentName: "Frontend",
          status: "completed",
          summary: `Updated ${changedFiles.length} workspace file(s).`,
          output: { changedFiles: changedFiles.map((f) => f.path) },
          durationMs: Date.now() - t0,
          existingTaskId: frontendTaskId,
        });
        yield {
          type: "agent.status",
          data: {
            agent: "Frontend",
            status: "completed",
            summary: `Updated ${changedFiles.length} workspace file(s).`,
          },
        };
      }

      if (changedFiles.length > 0) {
        const snap = await createProjectVersionSnapshot({
          projectId: opts.projectId,
          userId: opts.userId,
          label: `AI Build`,
          commitMessage: opts.prompt.slice(0, 140),
          snapshotType: "auto",
        });
        yield {
          type: "version.created",
          data: { versionNumber: snap.version_number, fileCount: snap.file_count },
        };
      }

      await db.collection("projects").doc(opts.projectId).update({
        status: "ready",
        preview_url: `/preview/${opts.projectId}`,
        last_activity_at: nowIso(),
        updated_at: nowIso(),
      });

      if (nextInteractionId) {
        await db.collection("conversations").doc(opts.conversationId).update({
          last_interaction_id: nextInteractionId,
          updated_at: nowIso(),
        });
      }

      const cleanSummaryText =
        fullAssistantResponse
          .replace(/<buildora_file[\s\S]*?<\/buildora_file>/gi, "")
          .replace(/<buildora_file[\s\S]*$/gi, "")
          .trim() ||
        `Updated ${changedFiles.length} file(s): ${changedFiles.map((f) => f.path).join(", ")}`;

      if (opts.onlyAgent === "Frontend" || opts.onlyAgent === "Backend") {
        yield {
          type: "done",
          data: {
            assistantText: cleanSummaryText,
            changedFiles: changedFiles.map((f) => f.path),
            modelUsed: finalModelUsed,
            totalTokens: totalTokensUsed,
          },
        };
        return;
      }

      finalAssistantSummary = cleanSummaryText;
      finalChangedPaths = changedFiles.map((f) => f.path);
    } catch (err) {
      if (backendTaskId) {
        await recordAgentTask({
          projectId: opts.projectId,
          projectName: project.name,
          userId: opts.userId,
          conversationId: opts.conversationId,
          agentName: "Backend",
          status: "failed",
          summary: "Generation interrupted",
          errorMessage: err instanceof Error ? err.message : "Error",
          durationMs: Date.now() - t0,
          existingTaskId: backendTaskId,
        });
      }
      if (frontendTaskId) {
        await recordAgentTask({
          projectId: opts.projectId,
          projectName: project.name,
          userId: opts.userId,
          conversationId: opts.conversationId,
          agentName: "Frontend",
          status: "failed",
          summary: "Generation interrupted",
          errorMessage: err instanceof Error ? err.message : "Error",
          durationMs: Date.now() - t0,
          existingTaskId: frontendTaskId,
        });
      }
      await db
        .collection("projects")
        .doc(opts.projectId)
        .update({
          status: existingFiles.length + changedFiles.length > 0 ? "ready" : "draft",
          last_activity_at: nowIso(),
          updated_at: nowIso(),
        })
        .catch(() => {});
      throw err;
    }
  }

  const currentFilesRaw = await listProjectFiles(opts.projectId, opts.userId);
  const currentFiles: ProjectFileInput[] = currentFilesRaw.map((f) => ({
    path: f.path,
    language: f.language,
    content: f.content,
  }));

  // STEP 5: TESTING AGENT
  if (!opts.onlyAgent || opts.onlyAgent === "Testing") {
    const t0 = Date.now();
    const taskId = await recordAgentTask({
      projectId: opts.projectId,
      projectName: project.name,
      userId: opts.userId,
      conversationId: opts.conversationId,
      agentName: "Testing",
      status: "running",
      summary: "Compiling and validating generated modules with esbuild...",
    });
    yield {
      type: "agent.status",
      data: {
        agent: "Testing",
        status: "running",
        summary: "Compiling and validating generated modules with esbuild...",
      },
    };

    let bundleResult = await bundleProjectPreview(currentFiles, project.name);

    // Self-healing auto-repair pass: if generated TSX truncated or has syntax errors (e.g. Unexpected end of file),
    // repair the broken file once before reporting failure.
    if (
      !bundleResult.success &&
      bundleResult.errors.length > 0 &&
      !opts.signal?.aborted &&
      !opts.onlyAgent
    ) {
      const targetErr = bundleResult.errors[0];
      const normalizedErrFile = targetErr.file.replace(/^virtual:/, "");
      const brokenFile =
        currentFiles.find((f) => f.path === normalizedErrFile) ||
        currentFiles.find((f) => f.path === "src/App.tsx");

      if (brokenFile) {
        yield {
          type: "agent.status",
          data: {
            agent: "Testing",
            status: "running",
            summary: `Auto-repairing compile error in ${brokenFile.path} (${targetErr.text})...`,
          },
        };
        try {
          const repairResp = await runTextModel({
            userId: opts.userId,
            requestedModel: activeModel,
            systemInstruction:
              "You are the Buildora Code Repair Engine. Fix compilation errors or truncated JSX/TSX endings and output ONLY a single <buildora_file path=\"...\" action=\"upsert\">...</buildora_file> tag with the complete, valid file code.",
            prompt: `Project: ${project.name}
Compile Error: ${brokenFile.path}:${targetErr.line} - ${targetErr.text}

Broken Source File (${brokenFile.path}):
${brokenFile.content.slice(0, 28_000)}`,
            allowFailover: opts.allowFailover,
            signal: opts.signal,
          });
          totalTokensUsed += repairResp.totalTokens;
          const repairMatch = repairResp.text.match(
            /<buildora_file\b[^>]*>([\s\S]*?)(?:<\/buildora_file>|$)/i
          );
          let repairedCode = (repairMatch ? repairMatch[1] : repairResp.text)
            .replace(/^\r?\n/, "")
            .replace(/\r?\n$/, "");
          const fenceMatch = repairedCode.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
          if (fenceMatch) repairedCode = fenceMatch[1];

          if (repairedCode.trim().length > 20) {
            await upsertProjectFile({
              projectId: opts.projectId,
              userId: opts.userId,
              path: brokenFile.path,
              language: detectLanguageFromPath(brokenFile.path),
              content: repairedCode,
            });
            yield {
              type: "file.updated",
              data: {
                path: brokenFile.path,
                language: detectLanguageFromPath(brokenFile.path),
                action: "upsert",
              },
            };
            const refreshedFiles = currentFiles.map((f) =>
              f.path === brokenFile.path ? { ...f, content: repairedCode } : f
            );
            bundleResult = await bundleProjectPreview(refreshedFiles, project.name);
          }
        } catch {
          // Keep original bundleResult if auto-repair could not run
        }
      }
    }

    const testSummary = bundleResult.success
      ? `Compiled ${bundleResult.fileCount} files cleanly with 0 errors.`
      : `Detected ${bundleResult.errors.length} compile error(s) across ${bundleResult.fileCount} files.`;

    await recordAgentTask({
      projectId: opts.projectId,
      projectName: project.name,
      userId: opts.userId,
      conversationId: opts.conversationId,
      agentName: "Testing",
      status: bundleResult.success ? "completed" : "failed",
      summary: testSummary,
      output: {
        success: bundleResult.success,
        errors: bundleResult.errors,
        warnings: bundleResult.warnings,
      },
      errorMessage: bundleResult.success
        ? undefined
        : bundleResult.errors.map((e) => e.text).join("; "),
      durationMs: Date.now() - t0,
      existingTaskId: taskId,
    });

    yield {
      type: "test.result",
      data: {
        success: bundleResult.success,
        errors: bundleResult.errors,
        warnings: bundleResult.warnings,
        summary: testSummary,
      },
    };
    yield {
      type: "agent.status",
      data: {
        agent: "Testing",
        status: bundleResult.success ? "completed" : "failed",
        summary: testSummary,
      },
    };

    if (opts.onlyAgent === "Testing") {
      yield { type: "done", data: { summary: testSummary, testResult: bundleResult } };
      return;
    }
  }

  // STEP 6: SECURITY AGENT
  if (!opts.onlyAgent || opts.onlyAgent === "Security") {
    const t0 = Date.now();
    const taskId = await recordAgentTask({
      projectId: opts.projectId,
      projectName: project.name,
      userId: opts.userId,
      conversationId: opts.conversationId,
      agentName: "Security",
      status: "running",
      summary: "Auditing generated code for vulnerabilities, secrets, and access controls...",
    });
    yield {
      type: "agent.status",
      data: {
        agent: "Security",
        status: "running",
        summary: "Auditing generated code for vulnerabilities, secrets, and access controls...",
      },
    };

    const scanResult = await executeProjectSecurityScan({
      userId: opts.userId,
      projectId: opts.projectId,
      files: currentFiles,
      requestedModel: activeModel,
      // Keep full LLM code audit on Security Center / Security Agent runs so live builds stay fast
      useAiReview: Boolean(opts.onlyAgent === "Security"),
      signal: opts.signal,
    });

    await recordAgentTask({
      projectId: opts.projectId,
      projectName: project.name,
      userId: opts.userId,
      conversationId: opts.conversationId,
      agentName: "Security",
      status: "completed",
      summary: scanResult.summary,
      output: {
        scanId: scanResult.scanId,
        overallRisk: scanResult.overallRisk,
        confirmedCount: scanResult.confirmedCount,
        suspectedCount: scanResult.suspectedCount,
      },
      durationMs: Date.now() - t0,
      existingTaskId: taskId,
    });

    yield { type: "security.result", data: { ...scanResult } };
    yield {
      type: "agent.status",
      data: {
        agent: "Security",
        status: "completed",
        summary: scanResult.summary,
      },
    };

    if (opts.onlyAgent === "Security") {
      yield { type: "done", data: { summary: scanResult.summary, scan: scanResult } };
      return;
    }
  }

  // Persist assistant message in Firestore
  await db.collection("messages").add({
    conversation_id: opts.conversationId,
    project_id: opts.projectId,
    user_id: opts.userId,
    role: "assistant",
    content: finalAssistantSummary,
    attachments: [],
    agent_steps: {
      changedFiles: finalChangedPaths,
      planSummary: plan.summary ?? null,
    },
    model_used: finalModelUsed,
    tokens_used: totalTokensUsed,
    created_at: nowIso(),
  });

  yield {
    type: "done",
    data: {
      assistantText: finalAssistantSummary,
      changedFiles: finalChangedPaths,
      modelUsed: finalModelUsed,
      totalTokens: totalTokensUsed,
    },
  };
}

/**
 * Runs real static security analysis + optional AI Security Agent code review
 * and persists scan + findings in Cloud Firestore.
 */
export async function executeProjectSecurityScan(opts: {
  userId: string;
  projectId: string;
  files: ProjectFileInput[];
  requestedModel?: string | null;
  retestOfScanId?: string | null;
  useAiReview?: boolean;
  signal?: AbortSignal;
}) {
  const db = getAdminDb();
  const scanRef = await db.collection("security_scans").add({
    project_id: opts.projectId,
    user_id: opts.userId,
    status: "running",
    overall_risk: "clean",
    summary: "Scan started",
    files_scanned: opts.files.length,
    confirmed_count: 0,
    suspected_count: 0,
    retest_of_scan_id: opts.retestOfScanId ?? null,
    created_at: nowIso(),
    completed_at: null,
  });
  const scanId = scanRef.id;

  const staticFindings = runStaticSecurityScan(opts.files);
  const allFindings: SecurityFindingDraft[] = [...staticFindings];

  if (opts.useAiReview && opts.files.length > 0) {
    try {
      const codeBundle = opts.files
        .map((f) => `FILE: ${f.path}\n${redactSecretsInText(f.content.slice(0, 4000))}`)
        .join("\n\n---\n\n")
        .slice(0, 28000);

      const aiReview = await runTextModel({
        userId: opts.userId,
        requestedModel: opts.requestedModel ?? "gemini-4-hydrogen",
        systemInstruction:
          "You are the Buildora Security Agent. Review the actual source files provided and report ONLY real, concrete security issues (auth bypass, missing input validation, unsafe DOM/SQL handling, sensitive exposure). Never invent nonexistent files or fake findings. Distinguish 'confirmed' (directly observed in code) from 'suspected' (potential architectural risk).",
        prompt: `Review these project source files for security vulnerabilities:\n\n${codeBundle}`,
        jsonSchema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            findings: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  severity: {
                    type: "string",
                    enum: ["critical", "high", "medium", "low", "informational"],
                  },
                  confidence: { type: "string", enum: ["confirmed", "suspected"] },
                  category: { type: "string" },
                  title: { type: "string" },
                  description: { type: "string" },
                  filePath: { type: "string" },
                  lineNumber: { type: ["integer", "null"] },
                  remediation: { type: "string" },
                },
                required: [
                  "severity",
                  "confidence",
                  "category",
                  "title",
                  "description",
                  "filePath",
                  "remediation",
                ],
              },
            },
          },
          required: ["summary", "findings"],
        },
        signal: opts.signal,
      });

      await recordAiUsage({
        userId: opts.userId,
        projectId: opts.projectId,
        actionType: "security_audit",
        model: aiReview.modelUsed,
        promptTokens: aiReview.promptTokens,
        completionTokens: aiReview.completionTokens,
        totalTokens: aiReview.totalTokens,
      });

      const parsed = extractJsonObject(aiReview.text);
      const validPaths = new Set(opts.files.map((f) => f.path));
      const aiFindings = Array.isArray(parsed.findings) ? parsed.findings : [];

      for (const item of aiFindings) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        const filePath = String(rec.filePath ?? "");
        if (!validPaths.has(filePath)) continue;
        const title = String(rec.title ?? "Security Observation");
        const alreadyFound = allFindings.some(
          (f) => f.filePath === filePath && f.title.toLowerCase() === title.toLowerCase()
        );
        if (!alreadyFound) {
          allFindings.push({
            severity: (["critical", "high", "medium", "low", "informational"].includes(
              String(rec.severity)
            )
              ? String(rec.severity)
              : "medium") as SecurityFindingDraft["severity"],
            confidence: rec.confidence === "confirmed" ? "confirmed" : "suspected",
            category: String(rec.category ?? "Code Review"),
            title,
            description: String(rec.description ?? ""),
            filePath,
            lineNumber: typeof rec.lineNumber === "number" ? rec.lineNumber : null,
            codeSnippet: null,
            remediation: String(rec.remediation ?? ""),
          });
        }
      }
    } catch {
      // Static scan results still complete honestly even if AI key is missing
    }
  }

  const batch = db.batch();
  const createdAt = nowIso();
  for (const finding of allFindings) {
    const fRef = db.collection("security_findings").doc();
    batch.set(fRef, {
      scan_id: scanId,
      project_id: opts.projectId,
      user_id: opts.userId,
      severity: finding.severity,
      confidence: finding.confidence,
      category: finding.category,
      title: finding.title,
      description: finding.description,
      file_path: finding.filePath,
      line_number: finding.lineNumber,
      code_snippet: finding.codeSnippet,
      remediation: finding.remediation,
      status: "open",
      created_at: createdAt,
    });
  }
  await batch.commit();

  if (opts.retestOfScanId) {
    const priorSnap = await db
      .collection("security_findings")
      .where("scan_id", "==", opts.retestOfScanId)
      .get();
    for (const pDoc of priorSnap.docs) {
      const p = pDoc.data() as {
        user_id?: string;
        project_id?: string;
        status?: string;
        file_path: string;
        title: string;
      };
      if (p.user_id !== opts.userId || p.project_id !== opts.projectId) continue;
      if (p.status !== "open") continue;
      const stillPresent = allFindings.some(
        (f) => f.filePath === p.file_path && f.title === p.title
      );
      if (!stillPresent) {
        await pDoc.ref.update({ status: "retested_clean" });
      }
    }
  }

  const confirmedCount = allFindings.filter((f) => f.confidence === "confirmed").length;
  const suspectedCount = allFindings.filter((f) => f.confidence === "suspected").length;
  const overallRisk = computeOverallRisk(allFindings);
  const summary =
    allFindings.length === 0
      ? `Scanned ${opts.files.length} files — no security findings detected.`
      : `Scanned ${opts.files.length} files: ${confirmedCount} confirmed, ${suspectedCount} suspected finding(s). Overall risk: ${overallRisk.toUpperCase()}.`;

  await scanRef.update({
    status: "completed",
    overall_risk: overallRisk,
    summary,
    confirmed_count: confirmedCount,
    suspected_count: suspectedCount,
    completed_at: nowIso(),
  });

  return {
    scanId,
    overallRisk,
    summary,
    filesScanned: opts.files.length,
    confirmedCount,
    suspectedCount,
    findings: allFindings,
  };
}
