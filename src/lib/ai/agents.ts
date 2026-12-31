import { getAdminDb } from "@/lib/firebase/admin";
import {
  createGenerationJob,
  createProjectVersionSnapshot,
  deleteProjectFile,
  getOwnedProject,
  getProjectRequirementsDoc,
  listProjectFiles,
  nowIso,
  recordAiUsage,
  updateGenerationJob,
  upsertProjectFile,
  upsertProjectRequirementsDoc,
} from "@/lib/db/firestore-store";
import {
  buildCatalogImportContext,
  resolveCatalogFilesToMaterialize,
  type MaterializedCatalogFile,
} from "@/lib/architect/catalog-matcher";
import type {
  ArchitectState,
  ProjectRequirements,
  ProjectSpecificationPlan,
} from "@/lib/architect/types";
import {
  resolveUserProviderKey,
  runTextModel,
  streamTextModel,
  type MultimodalAttachment,
} from "@/lib/ai/client";
import { GEMINI_DEFAULT_MODEL, normalizeModelId } from "@/lib/ai/models";
import {
  ANTIGRAVITY_BUILDER_STYLE_RULES,
  ANTIGRAVITY_PLANNER_INSTRUCTION,
  BUILDORA_DEVELOPER_SYSTEM_PROMPT,
  SCREENSHOT_ANALYSIS_RULES,
  WEBSITE_DETAIL_SPEC,
  buildConversationHistoryContext,
  buildWorkspaceFilesContext,
  formatFinalAssistantResponse,
  type ConversationMessageLike,
} from "@/lib/ai/prompt-context";
import {
  buildWebDesignSkillPrompt,
  detectWebDesignMode,
} from "@/lib/ai/web-design-skills";
import {
  buildCategoryDesignPrompt,
  resolveWebsiteCategoryBlueprint,
} from "@/lib/ai/category-design-engine";
import { buildProjectMemoryDigest } from "@/lib/ai/project-context";
import {
  runWorkspaceValidationAudit,
  validateDependencies,
  validateGeneratedFilePath,
} from "@/lib/ai/validation-engine";
import {
  getBoltPromptProfile,
  isFileLocked,
  normalizeLockedPaths,
  type PromptProfileId,
} from "@/lib/workbench/bolt-features";
import { isImageAttachment } from "@/lib/image-attachments";
import {
  buildRepairPrompt,
  extractImportedSiblingPaths,
  extractRepairedFileCode,
  groupErrorsByFile,
} from "@/lib/ai/code-repair";
import {
  bundleProjectPreview,
  repairLucideImports,
  validateLucideImports,
  validateUndeclaredIdentifiers,
} from "@/lib/preview/bundler";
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
    | "state.changed"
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
  promptProfile?: PromptProfileId;
  selectedCatalogIds?: string[];
  approvedPlan?: ProjectSpecificationPlan | null;
  requirements?: ProjectRequirements | null;
  signal?: AbortSignal;
}): AsyncGenerator<AgentStreamEvent> {
  const db = getAdminDb();
  const project = await getOwnedProject(opts.projectId, opts.userId);
  if (!project) {
    throw new Error("Project not found.");
  }

  const promptProfile = getBoltPromptProfile(opts.promptProfile);
  const lockedPaths = normalizeLockedPaths(project.locked_paths);
  const skippedLockedPaths = new Set<string>();
  const lockedFilesNotice =
    lockedPaths.length > 0
      ? `\nLOCKED FILES (READ-ONLY — DO NOT MODIFY, OVERWRITE, OR DELETE):\n${lockedPaths
          .map((p) => `- ${p}`)
          .join("\n")}\n`
      : "";

  const [existingFilesRaw, historySnap, reqDoc] = await Promise.all([
    listProjectFiles(opts.projectId, opts.userId),
    db.collection("messages").where("conversation_id", "==", opts.conversationId).get(),
    getProjectRequirementsDoc(opts.projectId, opts.userId),
  ]);
  const existingFiles: ProjectFileInput[] = existingFilesRaw.map((f) => ({
    path: f.path,
    language: f.language,
    content: f.content,
  }));
  const activeRequirements =
    opts.requirements ??
    ((reqDoc?.requirements ?? null) as ProjectRequirements | null);
  const activeApprovedPlan =
    opts.approvedPlan ??
    ((reqDoc?.plan ?? null) as ProjectSpecificationPlan | null);

  const job = await createGenerationJob({
    projectId: opts.projectId,
    userId: opts.userId,
    conversationId: opts.conversationId,
    state: "CREATING_PROJECT_PLAN",
    summary: "Starting Buildora generation workflow",
  });

  const emitState = async (state: ArchitectState, summary: string, extra?: { changedFiles?: string[]; errorMessage?: string | null }) => {
    await updateGenerationJob(job.id, {
      state,
      summary,
      ...(extra?.changedFiles ? { changed_files: extra.changedFiles } : {}),
      ...(extra?.errorMessage !== undefined ? { error_message: extra.errorMessage } : {}),
    });
    const completeness =
      state === "PREVIEW_READY"
        ? "Preview available"
        : state === "FAILED"
        ? "Validation required"
        : state === "CANCELLED"
        ? "Needs clarification"
        : "Generation in progress";
    if (reqDoc || activeRequirements) {
      await upsertProjectRequirementsDoc({
        projectId: opts.projectId,
        userId: opts.userId,
        conversationId: opts.conversationId,
        state,
        completenessStatus: completeness,
        requirements: (activeRequirements ?? reqDoc?.requirements ?? {}) as Record<string, unknown>,
        plan: (activeApprovedPlan ?? reqDoc?.plan ?? null) as Record<string, unknown> | null,
      }).catch(() => {});
    }
    return {
      type: "state.changed" as const,
      data: { jobId: job.id, state, completenessStatus: completeness, summary },
    };
  };

  yield await emitState("CREATING_PROJECT_PLAN", "Analyzing prompt, approved plan, and Buildora components...");
  const isFollowUp = existingFiles.length > 0;
  const historyMessages: ConversationMessageLike[] = historySnap.docs
    .map((d) => d.data() as ConversationMessageLike & { user_id?: string })
    .filter((m) => !m.user_id || m.user_id === opts.userId);
  const conversationHistoryContext = buildConversationHistoryContext(
    historyMessages,
    opts.prompt
  );
  const existingFilesContext = buildWorkspaceFilesContext(existingFiles, opts.prompt);
  const imageAttachmentCount = (opts.attachments ?? []).filter((a) => isImageAttachment(a)).length;
  const hasImageAttachments = imageAttachmentCount > 0;
  const designMode = detectWebDesignMode({
    prompt: opts.prompt,
    hasImages: hasImageAttachments,
    isFollowUp,
    existingFileCount: existingFiles.length,
  });
  const plannerWebDesignSkill = buildWebDesignSkillPrompt({
    mode: designMode.mode,
    role: "planner",
  });
  const builderWebDesignSkill = buildWebDesignSkillPrompt({
    mode: designMode.mode,
    role: "builder",
  });
  const categoryBlueprint = resolveWebsiteCategoryBlueprint(
    opts.prompt,
    project.application_type
  );
  const categoryDesignBlock =
    designMode.mode === "exact_homepage_replica" || designMode.mode === "error_screenshot_fix"
      ? ""
      : buildCategoryDesignPrompt(categoryBlueprint, { isFollowUp });
  const recentModNotes = historyMessages
    .filter((m) => m.role === "assistant" && Array.isArray(m.agent_steps?.changedFiles) && m.agent_steps.changedFiles.length > 0)
    .slice(-5)
    .map((m) => `Modified: ${m.agent_steps!.changedFiles!.join(", ")}`);
  const projectMemory = buildProjectMemoryDigest({
    projectName: project.name,
    framework: project.framework,
    applicationType: project.application_type,
    files: existingFiles,
    recentModifications: recentModNotes,
    statusLabel: isFollowUp ? "existing_project_edit" : "greenfield_build",
  });
  const requestedNorm = normalizeModelId(opts.requestedModel || project.preferred_model);
  let activeModel =
    requestedNorm.provider === "gemini" ? requestedNorm.model : GEMINI_DEFAULT_MODEL;
  const includeOpenCode = Boolean(await resolveUserProviderKey(opts.userId, "opencode"));
  const opencodeSessionId = `ses_${opts.projectId}_${opts.conversationId}`.slice(0, 64);
  let totalTokensUsed = 0;
  let creditChargedThisRun = false;
  const consumeBuildCredit = (): number => {
    if (creditChargedThisRun) return 0;
    creditChargedThisRun = true;
    return 1;
  };
  let finalModelUsed = activeModel;
  let nextInteractionId: string | null = opts.previousInteractionId ?? null;
  let finalAssistantSummary = "Build cycle completed.";
  let finalChangedPaths: string[] = [];
  let finalTestSummary: string | null = null;
  let finalSecuritySummary: string | null = null;

  // DISCUSS MODE (read-only advisory chat inspired by bolt.diy discuss-prompt):
  // Never modifies or creates project files.
  if (!promptProfile.editsFiles && !opts.onlyAgent) {
    const t0 = Date.now();
    const taskId = await recordAgentTask({
      projectId: opts.projectId,
      projectName: project.name,
      userId: opts.userId,
      conversationId: opts.conversationId,
      agentName: "Planner",
      status: "running",
      summary: "Reviewing workspace in read-only Discuss mode...",
    });
    try {
      const discussResp = await runTextModel({
        userId: opts.userId,
        requestedModel: activeModel,
        systemInstruction: `${BUILDORA_DEVELOPER_SYSTEM_PROMPT}\n\n${promptProfile.systemInstruction}`,
        prompt: `Project: ${project.name} (${project.application_type}, ${project.framework}, DB: ${project.database_preference})

${projectMemory.formatted}
${lockedFilesNotice}
Conversation History:
${conversationHistoryContext}

User Question (Discuss Mode — DO NOT edit files):
${opts.prompt}

Existing Workspace Files:
${existingFilesContext}`,
        attachments: opts.attachments,
        allowFailover: opts.allowFailover,
        geminiOnly: true,
        includeOpenCode,
        sessionId: opencodeSessionId,
        signal: opts.signal,
      });

      const cleanAnswer = discussResp.text
        .replace(/<buildora_file[\s\S]*?<\/buildora_file>/gi, "")
        .replace(/<buildora_file[\s\S]*$/gi, "")
        .trim();

      totalTokensUsed += discussResp.totalTokens;
      finalModelUsed = discussResp.modelUsed;

      await recordAiUsage({
        userId: opts.userId,
        projectId: opts.projectId,
        actionType: "agent_discuss",
        model: discussResp.modelUsed,
        promptTokens: discussResp.promptTokens,
        completionTokens: discussResp.completionTokens,
        totalTokens: discussResp.totalTokens,
        creditsCost: consumeBuildCredit(),
      });

      await recordAgentTask({
        projectId: opts.projectId,
        projectName: project.name,
        userId: opts.userId,
        conversationId: opts.conversationId,
        agentName: "Planner",
        status: "completed",
        summary: "Answered in read-only Discuss mode (0 files modified).",
        durationMs: Date.now() - t0,
        existingTaskId: taskId,
      });

      await db.collection("projects").doc(opts.projectId).update({
        status: existingFiles.length > 0 ? "ready" : "draft",
        last_activity_at: nowIso(),
        updated_at: nowIso(),
      });

      await db.collection("messages").add({
        conversation_id: opts.conversationId,
        project_id: opts.projectId,
        user_id: opts.userId,
        role: "assistant",
        content: cleanAnswer,
        attachments: [],
        agent_steps: {
          messageType: "discuss_answer",
          promptProfile: "discuss",
          changedFiles: [],
        },
        model_used: finalModelUsed,
        tokens_used: totalTokensUsed,
        created_at: nowIso(),
      });

      yield await emitState(
        existingFiles.length > 0 ? "PREVIEW_READY" : "DISCOVERY",
        "Answered in Discuss mode (no files modified).",
        { changedFiles: [] }
      );
      yield {
        type: "done",
        data: {
          jobId: job.id,
          state: existingFiles.length > 0 ? "PREVIEW_READY" : "DISCOVERY",
          mode: "discuss",
          assistantText: cleanAnswer,
          changedFiles: [],
          modelUsed: finalModelUsed,
          totalTokens: totalTokensUsed,
        },
      };
      return;
    } catch (err) {
      await recordAgentTask({
        projectId: opts.projectId,
        projectName: project.name,
        userId: opts.userId,
        conversationId: opts.conversationId,
        agentName: "Planner",
        status: "failed",
        summary: "Discuss mode request failed",
        errorMessage: err instanceof Error ? err.message : "Discuss error",
        durationMs: Date.now() - t0,
        existingTaskId: taskId,
      });
      await db
        .collection("projects")
        .doc(opts.projectId)
        .update({
          status: existingFiles.length > 0 ? "ready" : "draft",
          updated_at: nowIso(),
        })
        .catch(() => {});
      throw err;
    }
  }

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
        summary:
          designMode.mode === "exact_homepage_replica"
            ? "Analyzing uploaded image pixel-by-pixel to replicate the exact same homepage..."
            : designMode.mode === "homepage_image_detail"
            ? "Auditing uploaded homepage image, extracting design tokens, and planning detailed sections..."
            : "Analyzing requirements and planning architecture...",
        designMode: designMode.mode,
        designBadge: designMode.badgeLabel,
      },
    };

    try {
      const plannerResp = await runTextModel({
        userId: opts.userId,
        requestedModel: activeModel,
        systemInstruction: hasImageAttachments
          ? `${BUILDORA_DEVELOPER_SYSTEM_PROMPT}\n\n${promptProfile.systemInstruction}\n\n${ANTIGRAVITY_PLANNER_INSTRUCTION}\n\n${SCREENSHOT_ANALYSIS_RULES}\n\n${plannerWebDesignSkill}${categoryDesignBlock ? `\n\n${categoryDesignBlock}` : ""}`
          : `${BUILDORA_DEVELOPER_SYSTEM_PROMPT}\n\n${promptProfile.systemInstruction}\n\n${ANTIGRAVITY_PLANNER_INSTRUCTION}\n\n${plannerWebDesignSkill}${categoryDesignBlock ? `\n\n${categoryDesignBlock}` : ""}`,
        prompt: `Project: ${project.name} (${project.application_type}, ${project.framework}, DB: ${project.database_preference}, Auth required: ${project.auth_required})
Detected Vertical Category: ${categoryBlueprint.label}

${projectMemory.formatted}
${lockedFilesNotice}

Conversation History (previous prompts & turns to preserve continuity):
${conversationHistoryContext}
${
  designMode.mode === "exact_homepage_replica"
    ? `\nAttached Homepage Image(s): ${imageAttachmentCount} image(s) attached — perform a STRICT 1:1 PIXEL & LAYOUT AUDIT to recreate the EXACT SAME HOMEPAGE. Fill exactReplicaSpec with exact brandName, headerNavItems, colorHexTokens, typographyStyle, heroExactTextAndLayout, exactSectionsInOrder (ONLY visible sections!), focalVisualDescriptions, borderRadiusAndShadowStyle, and doNotAdd.\n`
    : designMode.mode === "homepage_image_detail"
    ? `\nAttached Homepage / Design Image(s): ${imageAttachmentCount} image(s) attached — perform a thorough pixel-level visual audit. Extract exact approximate hex colors, surface hierarchy, font mood, spacing/grid rhythm, hero focal visual, visible copy, AND plan rich below-the-fold expansion sections + interactive micro-details matching the exact design style.\n`
    : hasImageAttachments
    ? `\nAttached Screenshots: ${imageAttachmentCount} image(s) attached — inspect every screenshot carefully and capture its exact layout, colors, copy, or visible errors in summary, designSystem, sections, and interactions.\n`
    : ""
}
Current User Request:
${opts.prompt}

Existing Workspace Files:
${existingFilesContext}`,
        attachments: opts.attachments,
        jsonSchema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            isIncrementalModification: { type: "boolean" },
            designSystem: {
              type: "object",
              properties: {
                palette: { type: "string" },
                typography: { type: "string" },
                mood: { type: "string" },
                spacingAndGrid: { type: "string" },
                surfaceAndDepth: { type: "string" },
                heroLayout: { type: "string" },
                visualMotifs: { type: "string" },
              },
              required: ["palette", "typography", "mood"],
            },
            exactReplicaSpec: {
              type: "object",
              properties: {
                brandName: { type: "string" },
                headerNavItems: { type: "array", items: { type: "string" } },
                colorHexTokens: { type: "string" },
                typographyStyle: { type: "string" },
                heroExactTextAndLayout: { type: "string" },
                exactSectionsInOrder: { type: "array", items: { type: "string" } },
                focalVisualDescriptions: { type: "array", items: { type: "string" } },
                borderRadiusAndShadowStyle: { type: "string" },
                doNotAdd: { type: "array", items: { type: "string" } },
              },
            },
            sectionBlueprints: { type: "array", items: { type: "string" } },
            targetAudience: { type: "string" },
            animationStrategy: { type: "string" },
            responsiveBehavior: { type: "string" },
            dataFlow: { type: "string" },
            validationPlan: { type: "array", items: { type: "string" } },
            warnings: { type: "array", items: { type: "string" } },
            sections: { type: "array", items: { type: "string" } },
            interactions: { type: "array", items: { type: "string" } },
            pages: { type: "array", items: { type: "string" } },
            apis: { type: "array", items: { type: "string" } },
            databaseTables: { type: "array", items: { type: "string" } },
            dependencies: { type: "array", items: { type: "string" } },
            filesToWrite: { type: "array", items: { type: "string" } },
          },
          required: [
            "summary",
            "isIncrementalModification",
            "designSystem",
            "sections",
            "interactions",
            "pages",
            "apis",
            "databaseTables",
            "filesToWrite",
          ],
        },
        allowFailover: opts.allowFailover,
        geminiOnly: true,
        includeOpenCode,
        sessionId: opencodeSessionId,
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
        creditsCost: consumeBuildCredit(),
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
          "You are the Buildora Database Agent (Antigravity engineering style). Read the full Conversation History and Existing Schema Files so updates build cleanly on prior prompts. Return strict JSON containing schema definitions (`migrationSql` for SQL/PostgreSQL OR `firestoreSchema` JSON/rules when Firestore is selected), an array of collection/table names (`tables`), and a warm, clear, explanatory `summary` describing what tables/collections were designed and why they support the user's goal. Never include destructive DROP statements unless explicitly requested.",
        prompt: `Project: ${project.name} (Preferred DB: ${project.database_preference})

Conversation History (previous prompts & turns):
${conversationHistoryContext}

Current User Request:
${opts.prompt}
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
        geminiOnly: true,
        includeOpenCode,
        sessionId: opencodeSessionId,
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
        creditsCost: consumeBuildCredit(),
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

  // STEP 2.5: MATERIALIZE SELECTED BUILDORA CATALOG COMPONENTS, ANIMATIONS & TEMPLATES
  let materializedCatalogFiles: MaterializedCatalogFile[] = [];
  let catalogImportContext = "";
  const explicitCatalogIds = opts.selectedCatalogIds ?? [];
  const hasCatalogSelection =
    explicitCatalogIds.length > 0 ||
    Boolean(activeRequirements?.selectedComponents?.length) ||
    Boolean(activeRequirements?.selectedAnimations?.length) ||
    Boolean(activeRequirements?.selectedMotionTemplates?.length);

  if (!opts.onlyAgent && hasCatalogSelection) {
    materializedCatalogFiles = resolveCatalogFilesToMaterialize({
      selectedIds: explicitCatalogIds,
      components: activeRequirements?.selectedComponents,
      animations: activeRequirements?.selectedAnimations,
      templates: activeRequirements?.selectedMotionTemplates,
    });
    const existingByPath = new Set(existingFiles.map((f) => f.path));
    for (const catFile of materializedCatalogFiles) {
      if (isFileLocked(catFile.path, lockedPaths)) {
        skippedLockedPaths.add(catFile.path);
        continue;
      }
      if (existingByPath.has(catFile.path) && !explicitCatalogIds.includes(catFile.assetRef?.id ?? "")) {
        continue;
      }
      await upsertProjectFile({
        projectId: opts.projectId,
        userId: opts.userId,
        path: catFile.path,
        language: catFile.language,
        content: catFile.content,
      });
      if (!existingFiles.some((f) => f.path === catFile.path)) {
        existingFiles.push({
          path: catFile.path,
          language: catFile.language,
          content: catFile.content,
        });
      }
      if (!finalChangedPaths.includes(catFile.path)) {
        finalChangedPaths.push(catFile.path);
      }
      yield {
        type: "file.updated",
        data: { path: catFile.path, language: catFile.language, action: "upsert" },
      };
    }
    catalogImportContext = buildCatalogImportContext(materializedCatalogFiles);
  }

  // STEP 3 & 4: BACKEND + FRONTEND STREAMING GENERATION
  if (!opts.onlyAgent || opts.onlyAgent === "Frontend" || opts.onlyAgent === "Backend") {
    yield await emitState(
      "GENERATING_FILES",
      "Generating responsive frontend, backend handlers, and importing Buildora components..."
    );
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

    const systemPrompt = `${BUILDORA_DEVELOPER_SYSTEM_PROMPT}

${promptProfile.systemInstruction}

You are acting as the Buildora AI ${activeAgent} & Full-Stack Engineering Engine.
${ANTIGRAVITY_BUILDER_STYLE_RULES}

${hasImageAttachments ? `${SCREENSHOT_ANALYSIS_RULES}\n\n` : ""}${builderWebDesignSkill}${
      categoryDesignBlock ? `\n\n${categoryDesignBlock}` : ""
    }${
      designMode.mode === "exact_homepage_replica"
        ? ""
        : `\n\n${WEBSITE_DETAIL_SPEC}`
    }

CRITICAL TECHNICAL & BUILD RULES:
- For React/UI applications, ALWAYS output <buildora_file path="src/App.tsx" action="upsert"> FIRST before any other files, and ensure "src/App.tsx" exports a default React component (using React hooks, lucide-react icons, and Tailwind CSS utility classes) so the live sandboxed esbuild preview renders immediately.
${
  designMode.mode === "exact_homepage_replica"
    ? `- EXACT REPLICA PRIORITY: Replace "src/App.tsx" and "src/index.css" completely so the rendered homepage matches the uploaded image 1:1 — follow plan.exactReplicaSpec faithfully and DO NOT add unrequested extra sections, pricing tables, testimonials, or FAQ blocks missing from the image.`
    : `- Implement every planned section, designSystem token, and interaction from the Architecture Plan with thorough detail — never collapse rich sections into thin placeholders.`
}
- When building full websites or complex dashboards (${designMode.mode === "exact_homepage_replica" ? "EXACT HOMEPAGE REPLICA MODE" : "INITIAL GENERATION MODE"}), keep "src/App.tsx" concise (target 200-450 lines — never stuff 900+ lines into a single file!) by extracting types ("src/types.ts"), seed data ("src/data/mockData.ts"), custom CSS tokens/fonts/keyframes ("src/index.css"), and focused visual/section components ("src/components/...") across 2 to 6 files. Always close every </buildora_file> tag cleanly.
- You may split components into "src/components/..." and import them with relative paths (e.g. "./components/Navbar") or "@/components/..." and create backend API handlers under "src/app/api/.../route.ts" when backend logic is requested.
- Only use packages available in standard browser React + lucide-react + Tailwind CSS inside frontend UI components, and strictly use real lucide-react icon names (e.g. Shield, Lock, Activity, CheckCircle2, XCircle, AlertTriangle, ArrowRight, ArrowUpRight, Layers, Users, BarChart2, BarChart3, TrendingUp, CreditCard, Search, ShoppingBag, Plus, Minus, Calendar, Clock, MapPin, BookOpen, Award, Zap, Sparkles, Menu, X, Sliders, Download, Star, Briefcase, Code2, Database, Terminal, Bell, Settings, Sun, Moon, Play, Pause, ChevronRight, Globe, Mail, Flame, RefreshCw — never invent names like ChartBar2 or XCircle2).
- ${
      designMode.mode === "exact_homepage_replica"
        ? `For exact image replication, emit "src/App.tsx" and "src/index.css" (plus any helper components you create) so the preview matches the uploaded homepage screenshot directly.`
        : `If existing files exist (${isFollowUp ? "FOLLOW-UP MODIFICATION MODE" : "INITIAL GENERATION MODE"}), ONLY emit <buildora_file> blocks for files you are adding or modifying — preserve all untouched files and all constraints from previous prompts!`
    }
- NEVER embed real or fake secrets/passwords in source code.
- Write complete, working code inside every <buildora_file> block.`;

    const fullUserPrompt = `Project Name: ${project.name}
Application Type: ${project.application_type}
Framework: ${project.framework}
Database Preference: ${project.database_preference}
Auth Required: ${project.auth_required}

Project Memory Digest (preserve existing design tokens, exports, and components unless replacing):
${projectMemory.formatted}
${lockedFilesNotice}

Conversation History (connect with old prompts & carry forward prior requirements):
${conversationHistoryContext}

Current User Request:
${opts.prompt}
${
  designMode.mode === "exact_homepage_replica"
    ? `\nAttached Homepage Image(s): ${imageAttachmentCount} image(s) attached — RECREATE THIS EXACT SAME HOMEPAGE 1:1. Match exact colors, fonts, header/nav links, hero layout, copy/casing, button styles, spacing, borders, corner radii, cards, and inline SVG/CSS focal visuals matching the image. Do NOT invent unrequested extra sections!\n`
    : designMode.mode === "homepage_image_detail"
    ? `\nAttached Homepage / Design Image(s): ${imageAttachmentCount} image(s) attached — execute the Homepage Image → High-Detail Production Website Skill: match exact extracted colors, typography, layout ratios, borders, badges, and focal visuals; expand smoothly below the fold with cohesive domain sections; add real inline SVG/CSS visuals (zero broken /images paths); wire every interactive control; and document your design craft under "### Design Details Extracted".\n`
    : hasImageAttachments
    ? `\nAttached Screenshots: ${imageAttachmentCount} image(s) attached — analyze every screenshot carefully and faithfully implement or fix what is shown.\n`
    : ""
}
Architecture Plan:
${JSON.stringify(activeApprovedPlan ?? plan, null, 2)}

${activeRequirements ? `Confirmed Project Requirements:\n${JSON.stringify(activeRequirements, null, 2)}\n` : ""}
${catalogImportContext ? `${catalogImportContext}\n` : ""}
${generatedSchemaText ? `Generated Schema:\n${generatedSchemaText}\n` : ""}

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
      if (!validateGeneratedFilePath(filePath).allowed) {
        return null;
      }
      if (isFileLocked(filePath, lockedPaths)) {
        skippedLockedPaths.add(filePath);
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
        geminiOnly: true,
        includeOpenCode,
        sessionId: opencodeSessionId,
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
          finalModelUsed = chunk.modelUsed;
          totalTokensUsed += chunk.totalTokens;

          if (chunk.truncated) {
            yield {
              type: "agent.status",
              data: {
                agent: activeAgent,
                status: "running",
                summary:
                  "Output reached token cap; handing incomplete file(s) to AI Auto-Fix for completion...",
              },
            };
          }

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
            creditsCost: consumeBuildCredit(),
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
      finalChangedPaths = Array.from(
        new Set([...finalChangedPaths, ...changedFiles.map((f) => f.path)])
      );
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
  let currentFiles: ProjectFileInput[] = currentFilesRaw.map((f) => ({
    path: f.path,
    language: f.language,
    content: f.content,
  }));

  // STEP 5: TESTING AGENT (MULTI-PASS AI SELF-HEALING + ACCURACY VALIDATION)
  if (!opts.onlyAgent || opts.onlyAgent === "Testing") {
    yield await emitState("BUILDING_APPLICATION", "Bundling workspace modules with esbuild...");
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

    yield await emitState(
      "RUNNING_TESTS",
      "Running TypeScript undeclared-identifier, lucide-react icon, and build checks..."
    );
    const MAX_REPAIR_PASSES = 3;
    let totalAutoFixes = 0;
    let repairPassesRun = 0;
    const autoFixedPaths = new Set<string>();
    const declaredDeps = Array.isArray(plan.dependencies)
      ? plan.dependencies.map((d) => String(d))
      : [];

    let bundleResult = await bundleProjectPreview(currentFiles, project.name);
    let strictLucideErrors = validateLucideImports(currentFiles);
    let undeclaredErrors = bundleResult.success
      ? validateUndeclaredIdentifiers(currentFiles)
      : [];
    let validationAudit = runWorkspaceValidationAudit(currentFiles, declaredDeps);

    const collectRepairTargets = () => [
      ...bundleResult.errors,
      ...strictLucideErrors,
      ...undeclaredErrors,
      ...validationAudit.missingImports,
      ...validationAudit.truncationIssues,
      ...validationAudit.assetWarnings,
    ];

    for (
      let pass = 1;
      pass <= MAX_REPAIR_PASSES &&
      collectRepairTargets().length > 0 &&
      !opts.signal?.aborted &&
      !opts.onlyAgent;
      pass += 1
    ) {
      const combinedErrors = collectRepairTargets();
      const fileGroups = groupErrorsByFile(combinedErrors, currentFiles).slice(0, 3);
      if (fileGroups.length === 0) break;
      repairPassesRun = pass;

      let updatedInPass = false;
      for (const group of fileGroups) {
        if (opts.signal?.aborted) break;
        const brokenFile = group.file;
        if (isFileLocked(brokenFile.path, lockedPaths)) {
          skippedLockedPaths.add(brokenFile.path);
          continue;
        }
        const firstErr = group.errors[0];
        yield {
          type: "agent.status",
          data: {
            agent: "Testing",
            status: "running",
            summary: `Auto-fix pass ${pass}/${MAX_REPAIR_PASSES}: repairing ${group.errors.length} error(s) in ${brokenFile.path} (${firstErr?.text ?? "compile error"})...`,
          },
        };

        try {
          const relatedFiles = extractImportedSiblingPaths(brokenFile, currentFiles, 4);
          const repairResp = await runTextModel({
            userId: opts.userId,
            requestedModel: activeModel,
            systemInstruction:
              `${BUILDORA_DEVELOPER_SYSTEM_PROMPT}\n\nYou are acting as the Buildora AI Code Repair & Accuracy Engine. Fix ALL listed compile, TypeScript, JSX, missing-import, named/default export mismatch, and invalid lucide-react icon errors while preserving existing design and functionality from Conversation Context. Use only real lucide-react icon names. Output ONLY a single <buildora_file path="..." action="upsert">...</buildora_file> tag with the complete, valid file code (zero markdown prose outside the tag, zero TODOs).`,
            prompt: buildRepairPrompt({
              projectName: project.name,
              targetFile: brokenFile,
              errors: group.errors,
              relatedFiles,
              conversationHistoryContext,
            }),
            allowFailover: opts.allowFailover,
            geminiOnly: true,
            includeOpenCode,
            sessionId: opencodeSessionId,
            signal: opts.signal,
          });
          totalTokensUsed += repairResp.totalTokens;
          if (repairResp.switchedFrom) {
            yield {
              type: "model.switched",
              data: {
                from: repairResp.switchedFrom,
                to: repairResp.modelUsed,
                reason: repairResp.switchReason ?? "Primary model failed; auto-switched during repair.",
                agent: "Testing",
              },
            };
          }
          activeModel = repairResp.modelUsed;
          finalModelUsed = repairResp.modelUsed;

          let repairedCode = extractRepairedFileCode(repairResp.text);
          if (/\.(tsx|ts|jsx|js)$/i.test(brokenFile.path)) {
            repairedCode = repairLucideImports(repairedCode).code;
          }

          if (repairedCode.trim().length > 20 && repairedCode !== brokenFile.content) {
            await upsertProjectFile({
              projectId: opts.projectId,
              userId: opts.userId,
              path: brokenFile.path,
              language: detectLanguageFromPath(brokenFile.path),
              content: repairedCode,
            });
            currentFiles = currentFiles.map((f) =>
              f.path === brokenFile.path ? { ...f, content: repairedCode } : f
            );
            autoFixedPaths.add(brokenFile.path);
            if (!finalChangedPaths.includes(brokenFile.path)) {
              finalChangedPaths.push(brokenFile.path);
            }
            totalAutoFixes += group.errors.length;
            updatedInPass = true;
            yield {
              type: "file.updated",
              data: {
                path: brokenFile.path,
                language: detectLanguageFromPath(brokenFile.path),
                action: "upsert",
              },
            };
          }
        } catch {
          // Continue cleanly to next file or keep existing diagnostics
        }
      }

      if (!updatedInPass) break;
      bundleResult = await bundleProjectPreview(currentFiles, project.name);
      strictLucideErrors = validateLucideImports(currentFiles);
      undeclaredErrors = bundleResult.success
        ? validateUndeclaredIdentifiers(currentFiles)
        : [];
      validationAudit = runWorkspaceValidationAudit(currentFiles, declaredDeps);
    }

    if (autoFixedPaths.size > 0 && !opts.onlyAgent) {
      const snap = await createProjectVersionSnapshot({
        projectId: opts.projectId,
        userId: opts.userId,
        label: "AI Auto-Fix",
        commitMessage: `Auto-repaired ${totalAutoFixes} error(s) across ${Array.from(autoFixedPaths).join(", ")}`.slice(0, 140),
        snapshotType: "auto",
      });
      yield {
        type: "version.created",
        data: { versionNumber: snap.version_number, fileCount: snap.file_count },
      };
    }

    const allTestErrors = [
      ...bundleResult.errors,
      ...strictLucideErrors,
      ...undeclaredErrors,
      ...validationAudit.missingImports,
      ...validationAudit.truncationIssues,
    ];
    const qualityWarnings = [
      ...bundleResult.warnings,
      ...validationAudit.assetWarnings,
      ...validationAudit.responsiveWarnings,
      ...validationAudit.stubWarnings,
      ...validationAudit.animationWarnings,
    ];
    const depReport = validateDependencies([
      ...declaredDeps,
      ...validationAudit.dependencyReport.allowed,
      ...validationAudit.dependencyReport.flagged,
    ]);
    const testsPassed = bundleResult.success && allTestErrors.length === 0;
    const remainingErrors = allTestErrors.length;
    const testSummary = testsPassed
      ? autoFixedPaths.size > 0
        ? `Great news — auto-fixed ${totalAutoFixes} error(s) in ${Array.from(autoFixedPaths).join(", ")} (${repairPassesRun}/${MAX_REPAIR_PASSES} repair pass(es)); compiled ${bundleResult.fileCount} files cleanly with 0 errors${qualityWarnings.length > 0 ? ` (${qualityWarnings.length} quality notice(s))` : ""}.`
        : `Great news — compiled ${bundleResult.fileCount} files cleanly with 0 errors${qualityWarnings.length > 0 ? ` (${qualityWarnings.length} quality notice(s))` : ""}.`
      : `Found ${remainingErrors} remaining error(s) across ${bundleResult.fileCount} files${
          autoFixedPaths.size > 0 ? ` after ${repairPassesRun} repair pass(es) on ${autoFixedPaths.size} file(s)` : ""
        }. Review the diagnostics or run Auto-Fix to resolve them cleanly.`;
    finalTestSummary = testSummary;

    const validationReport = {
      passed: testsPassed,
      repairPassesRun,
      maxRepairPasses: MAX_REPAIR_PASSES,
      autoFixedFiles: Array.from(autoFixedPaths),
      categoryId: categoryBlueprint.id,
      designMode: designMode.mode,
      designTokenCount: projectMemory.designTokens.length,
      dependencyReport: depReport,
      auditCounts: {
        missingImports: validationAudit.missingImports.length,
        truncationIssues: validationAudit.truncationIssues.length,
        assetWarnings: validationAudit.assetWarnings.length,
        responsiveWarnings: validationAudit.responsiveWarnings.length,
        stubWarnings: validationAudit.stubWarnings.length,
        animationWarnings: validationAudit.animationWarnings.length,
      },
      toolsUnavailable: validationAudit.toolsUnavailable,
    };

    await recordAgentTask({
      projectId: opts.projectId,
      projectName: project.name,
      userId: opts.userId,
      conversationId: opts.conversationId,
      agentName: "Testing",
      status: testsPassed ? "completed" : "failed",
      summary: testSummary,
      output: {
        success: testsPassed,
        errors: allTestErrors,
        warnings: qualityWarnings,
        validationReport,
      },
      errorMessage: testsPassed
        ? undefined
        : allTestErrors.map((e) => e.text).join("; "),
      durationMs: Date.now() - t0,
      existingTaskId: taskId,
    });

    yield {
      type: "test.result",
      data: {
        success: testsPassed,
        errors: allTestErrors,
        warnings: qualityWarnings,
        validationReport,
        summary: testSummary,
      },
    };
    yield {
      type: "agent.status",
      data: {
        agent: "Testing",
        status: testsPassed ? "completed" : "failed",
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

    finalSecuritySummary = scanResult.summary;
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

  const lockedNote =
    skippedLockedPaths.size > 0
      ? `\n\n> **Locked files preserved (not modified):** ${Array.from(skippedLockedPaths)
          .map((p) => `\`${p}\``)
          .join(", ")}`
      : "";
  const formattedAssistantMessage = `${formatFinalAssistantResponse({
    rawAssistantText: finalAssistantSummary,
    changedPaths: finalChangedPaths,
    planSummary: typeof plan.summary === "string" ? plan.summary : null,
    testSummary: finalTestSummary,
    securitySummary: finalSecuritySummary,
  })}${lockedNote}`;

  const finalState: ArchitectState =
    finalTestSummary && /Found\s+\d+\s+remaining error/i.test(finalTestSummary)
      ? "FAILED"
      : "PREVIEW_READY";
  yield await emitState(
    finalState,
    finalState === "PREVIEW_READY"
      ? "Application built, validated, and ready in live preview."
      : "Validation found remaining errors — inspect diagnostics or run Auto-Fix.",
    { changedFiles: finalChangedPaths }
  );

  // Persist assistant message in Firestore
  await db.collection("messages").add({
    conversation_id: opts.conversationId,
    project_id: opts.projectId,
    user_id: opts.userId,
    role: "assistant",
    content: formattedAssistantMessage,
    attachments: [],
    agent_steps: {
      messageType: "completion_summary",
      state: finalState,
      changedFiles: finalChangedPaths,
      importedComponents: materializedCatalogFiles
        .filter((m) => m.assetRef)
        .map((m) => ({ name: m.assetRef!.name, path: m.path, kind: m.assetRef!.kind })),
      planSummary: plan.summary ?? null,
    },
    model_used: finalModelUsed,
    tokens_used: totalTokensUsed,
    created_at: nowIso(),
  });

  yield {
    type: "done",
    data: {
      jobId: job.id,
      state: finalState,
      assistantText: formattedAssistantMessage,
      changedFiles: finalChangedPaths,
      importedComponents: materializedCatalogFiles
        .filter((m) => m.assetRef)
        .map((m) => ({ name: m.assetRef!.name, path: m.path, kind: m.assetRef!.kind })),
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
        requestedModel: opts.requestedModel ?? GEMINI_DEFAULT_MODEL,
        systemInstruction:
          "You are the Buildora Security Agent. Review the actual source files provided and report ONLY real, concrete security issues (auth bypass, missing input validation, unsafe DOM/SQL handling, sensitive exposure). Never invent nonexistent files or fake findings. Distinguish 'confirmed' (directly observed in code) from 'suspected' (potential architectural risk). Use a calm, positive, constructive tone: explain clearly why each finding matters in plain language and provide concrete step-by-step remediation that helps the user strengthen their app.",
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
        geminiOnly: true,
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
