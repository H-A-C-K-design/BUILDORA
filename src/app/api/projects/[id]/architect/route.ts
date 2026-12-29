import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  getOwnedProject,
  getProjectRequirementsDoc,
  listClarificationQuestions,
  listProjectFiles,
  nowIso,
  recordClarificationAnswers,
  saveClarificationQuestions,
  upsertProjectRequirementsDoc,
  type FirestoreConversation,
} from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { runTextModel, resolveUserProviderKey } from "@/lib/ai/client";
import { GEMINI_DEFAULT_MODEL } from "@/lib/ai/models";
import {
  POSITIVE_EXPLANATION_STYLE_RULES,
  buildConversationHistoryContext,
  type ConversationMessageLike,
} from "@/lib/ai/prompt-context";
import { runStaticSecurityScan, computeOverallRisk, redactSecretsInText } from "@/lib/security/scanner";
import {
  applyAnswersToRequirements,
  buildBaseRequirements,
  buildDeterministicPlan,
  buildDynamicClarificationQuestions,
  classifyPromptIntent,
  computeCompletenessStatus,
  sanitizeLlmQuestions,
} from "@/lib/architect/engine";
import {
  lookupCatalogAssetById,
  matchBuildoraCatalogForPrompt,
  searchBuildoraCatalog,
} from "@/lib/architect/catalog-matcher";
import type {
  CatalogAssetRef,
  ClarificationQuestion,
  ProjectRequirements,
  ProjectSpecificationPlan,
} from "@/lib/architect/types";

export const dynamic = "force-dynamic";

const analyzeSchema = z.object({
  action: z.literal("analyze"),
  conversationId: z.string().min(1),
  prompt: z.string().trim().min(1).max(20_000),
  selectedCatalogIds: z.array(z.string().max(120)).max(20).optional(),
  autoMode: z.boolean().optional(),
});

const answerSchema = z.object({
  action: z.literal("answer"),
  conversationId: z.string().min(1),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(120),
        skipped: z.boolean().optional(),
        value: z
          .union([
            z.string().max(2000),
            z.array(z.string().max(200)).max(12),
            z.number(),
            z.boolean(),
            z.null(),
          ])
          .optional(),
      })
    )
    .min(1)
    .max(10),
});

const planActionSchema = z.object({
  action: z.literal("plan_action"),
  conversationId: z.string().min(1),
  planAction: z.enum(["approve", "improve", "modify", "attach_components"]),
  feedback: z.string().max(4000).optional(),
  selectedCatalogIds: z.array(z.string().max(120)).max(20).optional(),
});

const catalogSearchSchema = z.object({
  action: z.literal("catalog_search"),
  query: z.string().max(120).optional(),
  limit: z.number().int().min(1).max(40).optional(),
});

const requestSchema = z.discriminatedUnion("action", [
  analyzeSchema,
  answerSchema,
  planActionSchema,
  catalogSearchSchema,
]);

function extractJson(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function hydrateQuestionsFromDocs(
  docs: Awaited<ReturnType<typeof listClarificationQuestions>>
): ClarificationQuestion[] {
  return docs.map((d) => ({
    id: d.id.includes("__") ? d.id.split("__").slice(1).join("__") : d.id,
    batchId: d.batch_id,
    field: d.field,
    title: d.title,
    explanation: d.explanation,
    inputType: d.input_type as ClarificationQuestion["inputType"],
    options: d.options ?? [],
    recommendedValue: d.recommended_value,
    required: d.required,
    status: d.status,
    answer: d.answer,
    createdAt: d.created_at,
  }));
}

async function generatePlanWithLlmFallback(opts: {
  userId: string;
  requirements: ProjectRequirements;
  existingFilePaths: string[];
  historyContext: string;
  feedback?: string;
}): Promise<ProjectSpecificationPlan> {
  const fallback = buildDeterministicPlan(opts.requirements, opts.existingFilePaths);
  const includeOpenCode = Boolean(await resolveUserProviderKey(opts.userId, "opencode"));

  try {
    const resp = await runTextModel({
      userId: opts.userId,
      requestedModel: GEMINI_DEFAULT_MODEL,
      systemInstruction: `You are the Buildora AI Product Architect. Produce a complete, concrete, encouraging 16-part project specification plan grounded strictly in the user's confirmed requirements. Never invent fake database rows or claim features are already built.
${POSITIVE_EXPLANATION_STYLE_RULES}
Return strict valid JSON matching the schema.`,
      prompt: `Confirmed Requirements:\n${JSON.stringify(opts.requirements, null, 2)}\n\nExisting Files: ${opts.existingFilePaths.join(", ") || "(None — greenfield)"}\n\nConversation History:\n${opts.historyContext}${opts.feedback ? `\n\nUser Plan Feedback to Incorporate:\n${opts.feedback}` : ""}`,
      jsonSchema: {
        type: "object",
        properties: {
          overview: { type: "string" },
          problemStatement: { type: "string" },
          objectives: { type: "array", items: { type: "string" } },
          targetAudience: { type: "string" },
          userRoles: { type: "array", items: { type: "string" } },
          pageStructure: { type: "array", items: { type: "string" } },
          featureList: { type: "array", items: { type: "string" } },
          frontendArchitecture: { type: "string" },
          backendArchitecture: { type: "string" },
          databaseSchema: { type: "string" },
          apiEndpoints: { type: "array", items: { type: "string" } },
          authWorkflow: { type: "string" },
          externalIntegrations: { type: "array", items: { type: "string" } },
          securityConsiderations: { type: "array", items: { type: "string" } },
          testingStrategy: { type: "string" },
          deploymentRequirements: { type: "string" },
          filesToWrite: { type: "array", items: { type: "string" } },
        },
        required: [
          "overview",
          "problemStatement",
          "objectives",
          "pageStructure",
          "featureList",
          "frontendArchitecture",
          "backendArchitecture",
          "databaseSchema",
          "apiEndpoints",
          "authWorkflow",
          "securityConsiderations",
          "testingStrategy",
          "deploymentRequirements",
        ],
      },
      allowFailover: true,
      geminiOnly: true,
      includeOpenCode,
    });

    const parsed = extractJson(resp.text);
    if (!parsed) return fallback;

    const strOr = (k: string, fb: string) =>
      typeof parsed[k] === "string" && String(parsed[k]).trim() ? String(parsed[k]).trim() : fb;
    const arrOr = (k: string, fb: string[]) =>
      Array.isArray(parsed[k]) && (parsed[k] as unknown[]).length > 0
        ? (parsed[k] as unknown[]).map((v) => String(v)).filter(Boolean)
        : fb;

    const catalogPaths = [
      ...opts.requirements.selectedComponents.map((c) => c.fileName),
      ...opts.requirements.selectedMotionTemplates.map((t) => t.fileName),
    ];

    return {
      ...fallback,
      overview: strOr("overview", fallback.overview),
      problemStatement: strOr("problemStatement", fallback.problemStatement),
      objectives: arrOr("objectives", fallback.objectives),
      targetAudience: strOr("targetAudience", fallback.targetAudience),
      userRoles: arrOr("userRoles", fallback.userRoles),
      pageStructure: arrOr("pageStructure", fallback.pageStructure),
      featureList: arrOr("featureList", fallback.featureList),
      frontendArchitecture: strOr("frontendArchitecture", fallback.frontendArchitecture),
      backendArchitecture: strOr("backendArchitecture", fallback.backendArchitecture),
      databaseSchema: strOr("databaseSchema", fallback.databaseSchema),
      apiEndpoints: arrOr("apiEndpoints", fallback.apiEndpoints),
      authWorkflow: strOr("authWorkflow", fallback.authWorkflow),
      externalIntegrations: arrOr("externalIntegrations", fallback.externalIntegrations),
      securityConsiderations: arrOr("securityConsiderations", fallback.securityConsiderations),
      testingStrategy: strOr("testingStrategy", fallback.testingStrategy),
      deploymentRequirements: strOr("deploymentRequirements", fallback.deploymentRequirements),
      filesToWrite: Array.from(
        new Set([...arrOr("filesToWrite", fallback.filesToWrite), ...catalogPaths.slice(0, 6)])
      ),
      approved: false,
      updatedAt: nowIso(),
    };
  } catch {
    return fallback;
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const rl = checkRateLimit({ key: `architect:${user.id}`, limit: 40, windowMs: 300_000 });
    if (!rl.allowed) {
      return jsonError("Rate limit exceeded for AI Architect requests. Please wait briefly.", 429);
    }

    const { id: projectId } = await context.params;
    const body = requestSchema.parse(await req.json());

    if (body.action === "catalog_search") {
      const results = searchBuildoraCatalog(body.query ?? "", body.limit ?? 20);
      return jsonOk({ items: results });
    }

    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const convDoc = await db.collection("conversations").doc(body.conversationId).get();
    const conv = convDoc.exists ? (convDoc.data() as FirestoreConversation) : null;
    if (!conv || conv.project_id !== projectId || conv.user_id !== user.id) {
      return jsonError("Conversation not found", 404);
    }

    const [existingFiles, existingReqDoc, existingQuestionDocs, msgSnap] = await Promise.all([
      listProjectFiles(projectId, user.id),
      getProjectRequirementsDoc(projectId, user.id),
      listClarificationQuestions(projectId, user.id),
      db.collection("messages").where("conversation_id", "==", convDoc.id).get(),
    ]);

    const historyMessages: ConversationMessageLike[] = msgSnap.docs
      .map((d) => d.data() as ConversationMessageLike & { user_id?: string })
      .filter((m) => !m.user_id || m.user_id === user.id);

    const priorReq = (existingReqDoc?.requirements ?? null) as Partial<ProjectRequirements> | null;
    const priorQuestions = hydrateQuestionsFromDocs(existingQuestionDocs);
    const alreadyAnsweredFields = new Set(
      priorQuestions.filter((q) => q.status !== "pending").map((q) => q.field)
    );

    if (body.action === "analyze") {
      const historyContext = buildConversationHistoryContext(historyMessages, body.prompt);
      const selectedRefs: CatalogAssetRef[] = (body.selectedCatalogIds ?? [])
        .map(lookupCatalogAssetById)
        .filter((x): x is CatalogAssetRef => Boolean(x));

      const intent = classifyPromptIntent(body.prompt, existingFiles.length > 0);
      const baseReq = buildBaseRequirements({
        prompt: body.prompt,
        projectName: project.name,
        databasePreference: project.database_preference,
        authRequired: project.auth_required,
        prior: priorReq,
        selectedCatalog: {
          components: selectedRefs.filter((r) => r.kind === "component"),
          animations: selectedRefs.filter((r) => r.kind === "animation"),
          templates: selectedRefs.filter((r) => r.kind === "template"),
        },
      });
      const catalogMatches = matchBuildoraCatalogForPrompt({
        prompt: body.prompt,
        category: baseReq.category,
      });

      // Security audit intent: run real static scan honestly and ask scope!
      if (intent === "security_audit") {
        const findings = runStaticSecurityScan(
          existingFiles.map((f) => ({ path: f.path, language: f.language, content: f.content }))
        );
        const risk = computeOverallRisk(findings);
        const batchId = `sec_${Date.now()}`;
        const scopeQuestions = sanitizeLlmQuestions(
          [
            {
              field: "security_scope",
              title: "Which security hardening scope should I prioritize next?",
              explanation: `I ran a real static check across ${existingFiles.length} file(s) and found ${findings.length} finding(s) (risk: ${risk.toUpperCase()}). Static checks never guarantee 100% security — choosing a scope helps target concrete fixes.`,
              inputType: "multiple",
              options: [
                { value: "Input validation & XSS safety", label: "Input validation & XSS safety", recommended: true },
                { value: "Auth & role-based access checks", label: "Auth & role-based access checks", recommended: true },
                { value: "Secret exposure & env hygiene", label: "Secret exposure & env hygiene" },
                { value: "SQL/query parameterization", label: "SQL/query parameterization" },
              ],
              recommendedValue: ["Input validation & XSS safety", "Auth & role-based access checks"],
              required: false,
            },
          ],
          new Set(),
          batchId
        );

        await db.collection("messages").add({
          conversation_id: convDoc.id,
          project_id: projectId,
          user_id: user.id,
          role: "user",
          content: body.prompt,
          attachments: [],
          agent_steps: { messageType: "normal_message" },
          model_used: null,
          tokens_used: 0,
          created_at: nowIso(),
        });

        const auditSummary =
          existingFiles.length === 0
            ? "No generated files exist yet to scan. Tell me what you want to build and I will include security best practices from the start — note that no static check can guarantee complete security."
            : `I completed a real static security check across **${existingFiles.length} file(s)**: found **${findings.length}** finding(s) (overall risk: **${risk.toUpperCase()}**). No automated tool can guarantee complete security, so please choose the hardening scope below.`;

        await saveClarificationQuestions({
          projectId,
          userId: user.id,
          conversationId: convDoc.id,
          questions: scopeQuestions,
        });

        await db.collection("messages").add({
          conversation_id: convDoc.id,
          project_id: projectId,
          user_id: user.id,
          role: "assistant",
          content: auditSummary,
          attachments: [],
          agent_steps: {
            messageType: "clarification_questions",
            questions: scopeQuestions,
            securityFindingsCount: findings.length,
            overallRisk: risk,
          },
          model_used: "static-scanner",
          tokens_used: 0,
          created_at: nowIso(),
        });

        await upsertProjectRequirementsDoc({
          projectId,
          userId: user.id,
          conversationId: convDoc.id,
          state: "AWAITING_ANSWERS",
          completenessStatus: "Needs clarification",
          requirements: baseReq as unknown as Record<string, unknown>,
          plan: existingReqDoc?.plan ?? null,
        });

        return jsonOk({
          intent,
          state: "AWAITING_ANSWERS",
          completenessStatus: "Needs clarification",
          requirements: baseReq,
          questions: scopeQuestions,
          plan: existingReqDoc?.plan ?? null,
          message: auditSummary,
          catalogMatches,
          securityScan: { filesScanned: existingFiles.length, findingsCount: findings.length, overallRisk: risk },
        });
      }

      // Direct modification or auto-mode: skip questions and prepare to update affected files
      if (intent === "modification" || body.autoMode) {
        const plan = buildDeterministicPlan(
          { ...baseReq, confirmed: true },
          existingFiles.map((f) => f.path)
        );
        plan.approved = Boolean(body.autoMode || intent === "modification");
        plan.approvedAt = plan.approved ? nowIso() : null;
        await upsertProjectRequirementsDoc({
          projectId,
          userId: user.id,
          conversationId: convDoc.id,
          state: "GENERATING_FILES",
          completenessStatus: "Ready for generation",
          requirements: { ...baseReq, confirmed: true } as unknown as Record<string, unknown>,
          plan: plan as unknown as Record<string, unknown>,
        });
        return jsonOk({
          intent,
          state: "GENERATING_FILES",
          completenessStatus: "Ready for generation",
          requirements: { ...baseReq, confirmed: true },
          questions: [],
          plan,
          message:
            intent === "modification"
              ? "Got it — I understand your existing project context and will update only the affected files."
              : "Auto-Build enabled — proceeding directly with recommended defaults and Buildora components.",
          autoApproveRecommended: true,
          catalogMatches,
        });
      }

      // Simple one-page landing page: skip unnecessary questions and produce concise plan immediately!
      if (intent === "greenfield_simple") {
        await db.collection("messages").add({
          conversation_id: convDoc.id,
          project_id: projectId,
          user_id: user.id,
          role: "user",
          content: body.prompt,
          attachments: [],
          agent_steps: { messageType: "normal_message" },
          model_used: null,
          tokens_used: 0,
          created_at: nowIso(),
        });

        const plan = await generatePlanWithLlmFallback({
          userId: user.id,
          requirements: baseReq,
          existingFilePaths: existingFiles.map((f) => f.path),
          historyContext,
        });

        const planMsg = `Great choice — since this is a focused one-page business site, I applied sensible defaults and skipped unnecessary setup questions. Review the plan below (including ${baseReq.selectedComponents.length} matched Buildora UI components & ${baseReq.selectedAnimations.length} animations) and click **Approve Plan** or **Start Generation** when ready!`;

        await db.collection("messages").add({
          conversation_id: convDoc.id,
          project_id: projectId,
          user_id: user.id,
          role: "assistant",
          content: planMsg,
          attachments: [],
          agent_steps: {
            messageType: "project_plan",
            plan,
          },
          model_used: GEMINI_DEFAULT_MODEL,
          tokens_used: 0,
          created_at: nowIso(),
        });

        await upsertProjectRequirementsDoc({
          projectId,
          userId: user.id,
          conversationId: convDoc.id,
          state: "AWAITING_APPROVAL",
          completenessStatus: "Ready for project planning",
          requirements: baseReq as unknown as Record<string, unknown>,
          plan: plan as unknown as Record<string, unknown>,
        });

        return jsonOk({
          intent,
          state: "AWAITING_APPROVAL",
          completenessStatus: "Ready for project planning",
          requirements: baseReq,
          questions: [],
          plan,
          message: planMsg,
          autoApproveRecommended: false,
          catalogMatches,
        });
      }

      // Complex greenfield prompt: use LLM (with deterministic fallback) to generate 1–3 smart questions
      const batchId = `b_${Date.now()}`;
      let generatedQuestions = buildDynamicClarificationQuestions({
        prompt: body.prompt,
        requirements: baseReq,
        alreadyAnsweredFields,
        batchId,
      });

      const includeOpenCode = Boolean(await resolveUserProviderKey(user.id, "opencode"));
      try {
        const llmResp = await runTextModel({
          userId: user.id,
          requestedModel: GEMINI_DEFAULT_MODEL,
          systemInstruction: `You are the Buildora AI Product Architect. Analyze the user's prompt carefully and ask ONLY the most important missing implementation questions (maximum 3, ZERO questions already answered in the prompt or prior answers). Explain clearly why each question matters and suggest a recommended default. Never ask for secret API keys.
${POSITIVE_EXPLANATION_STYLE_RULES}
Return strict valid JSON matching the schema.`,
          prompt: `User Prompt:\n${body.prompt}\n\nDetected Category: ${baseReq.category}\nAlready Extracted Roles: ${baseReq.userRoles.join(", ") || "None"}\nAlready Extracted Features: ${baseReq.features.join(", ") || "None"}\nAlready Answered Fields (DO NOT REPEAT): ${Array.from(alreadyAnsweredFields).join(", ") || "None"}\n\nMatched Buildora Catalog Assets:\n- Components: ${baseReq.selectedComponents.map((c) => c.name).join(", ")}\n- Animations: ${baseReq.selectedAnimations.map((a) => a.name).join(", ")}`,
          jsonSchema: {
            type: "object",
            properties: {
              intro: { type: "string" },
              needsClarification: { type: "boolean" },
              questions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    field: { type: "string" },
                    title: { type: "string" },
                    explanation: { type: "string" },
                    inputType: {
                      type: "string",
                      enum: ["single", "multiple", "text", "number", "yes_no", "technology"],
                    },
                    options: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          value: { type: "string" },
                          label: { type: "string" },
                          recommended: { type: "boolean" },
                        },
                        required: ["value", "label"],
                      },
                    },
                    recommendedValue: { type: "string" },
                    required: { type: "boolean" },
                  },
                  required: ["field", "title", "explanation", "inputType", "options"],
                },
              },
            },
            required: ["intro", "needsClarification", "questions"],
          },
          allowFailover: true,
          geminiOnly: true,
          includeOpenCode,
        });

        const parsed = extractJson(llmResp.text);
        if (parsed) {
          const llmQs = sanitizeLlmQuestions(parsed.questions, alreadyAnsweredFields, batchId);
          if (llmQs.length > 0) {
            generatedQuestions = llmQs;
          } else if (parsed.needsClarification === false) {
            generatedQuestions = [];
          }
        }
      } catch {
        // Keep smart deterministic questions cleanly when LLM times out or key missing
      }

      await db.collection("messages").add({
        conversation_id: convDoc.id,
        project_id: projectId,
        user_id: user.id,
        role: "user",
        content: body.prompt,
        attachments: [],
        agent_steps: { messageType: "normal_message" },
        model_used: null,
        tokens_used: 0,
        created_at: nowIso(),
      });

      if (generatedQuestions.length > 0) {
        const introMsg = `Great project idea! Before I generate the code, I picked **${generatedQuestions.length}** quick question(s) to make sure the architecture, roles, and Buildora components match what you want. You can pick recommended defaults or skip optional ones.`;

        await saveClarificationQuestions({
          projectId,
          userId: user.id,
          conversationId: convDoc.id,
          questions: generatedQuestions,
        });

        await db.collection("messages").add({
          conversation_id: convDoc.id,
          project_id: projectId,
          user_id: user.id,
          role: "assistant",
          content: introMsg,
          attachments: [],
          agent_steps: {
            messageType: "clarification_questions",
            questions: generatedQuestions,
            catalogMatches,
          },
          model_used: GEMINI_DEFAULT_MODEL,
          tokens_used: 0,
          created_at: nowIso(),
        });

        await upsertProjectRequirementsDoc({
          projectId,
          userId: user.id,
          conversationId: convDoc.id,
          state: "AWAITING_ANSWERS",
          completenessStatus: "Needs clarification",
          requirements: baseReq as unknown as Record<string, unknown>,
          plan: null,
        });

        return jsonOk({
          intent,
          state: "AWAITING_ANSWERS",
          completenessStatus: "Needs clarification",
          requirements: baseReq,
          questions: generatedQuestions,
          plan: null,
          message: introMsg,
          autoApproveRecommended: false,
          catalogMatches,
        });
      }

      // Already complete — jump directly to plan!
      const plan = await generatePlanWithLlmFallback({
        userId: user.id,
        requirements: baseReq,
        existingFilePaths: existingFiles.map((f) => f.path),
        historyContext,
      });

      const readyMsg = `You already gave clear details — I drafted a complete **${baseReq.category}** plan with matched Buildora components ready for approval.`;

      await db.collection("messages").add({
        conversation_id: convDoc.id,
        project_id: projectId,
        user_id: user.id,
        role: "assistant",
        content: readyMsg,
        attachments: [],
        agent_steps: { messageType: "project_plan", plan },
        model_used: GEMINI_DEFAULT_MODEL,
        tokens_used: 0,
        created_at: nowIso(),
      });

      await upsertProjectRequirementsDoc({
        projectId,
        userId: user.id,
        conversationId: convDoc.id,
        state: "AWAITING_APPROVAL",
        completenessStatus: "Ready for project planning",
        requirements: baseReq as unknown as Record<string, unknown>,
        plan: plan as unknown as Record<string, unknown>,
      });

      return jsonOk({
        intent,
        state: "AWAITING_APPROVAL",
        completenessStatus: "Ready for project planning",
        requirements: baseReq,
        questions: [],
        plan,
        message: readyMsg,
        autoApproveRecommended: false,
        catalogMatches,
      });
    }

    if (body.action === "answer") {
      if (!priorReq) {
        return jsonError("No active requirements found. Start by sending a project prompt.", 400);
      }

      const fullPriorReq = buildBaseRequirements({
        prompt: priorReq.originalPrompt || project.name,
        projectName: project.name,
        prior: priorReq,
      });

      const { requirements: updatedReq, updatedQuestions } = applyAnswersToRequirements(
        fullPriorReq,
        priorQuestions,
        body.answers
      );

      await recordClarificationAnswers({
        projectId,
        userId: user.id,
        conversationId: convDoc.id,
        answers: body.answers,
      });

      const answerSummaryLines = body.answers.map((a) => {
        const q = priorQuestions.find((pq) => pq.id === a.questionId);
        const label = q?.title ?? a.questionId;
        const val = a.skipped
          ? `Skipped (using default: ${Array.isArray(q?.recommendedValue) ? q.recommendedValue.join(", ") : q?.recommendedValue ?? "none"})`
          : Array.isArray(a.value)
          ? a.value.join(", ")
          : String(a.value ?? "");
        return `- **${label}:** ${val}`;
      });

      await db.collection("messages").add({
        conversation_id: convDoc.id,
        project_id: projectId,
        user_id: user.id,
        role: "user",
        content: answerSummaryLines.join("\n"),
        attachments: [],
        agent_steps: { messageType: "normal_message", answersSubmitted: true },
        model_used: null,
        tokens_used: 0,
        created_at: nowIso(),
      });

      const historyContext = buildConversationHistoryContext(historyMessages, "");
      const plan = await generatePlanWithLlmFallback({
        userId: user.id,
        requirements: updatedReq,
        existingFilePaths: existingFiles.map((f) => f.path),
        historyContext,
      });

      const planMessage = `Awesome — I saved your preferences and prepared the full **Project Specification Plan** below, including **${plan.recommendedComponents.length} Buildora UI component(s)**, **${plan.recommendedAnimations.length} animation effect(s)**, and **${plan.recommendedMotionTemplates.length} motion template(s)** to import directly into your project. Review it and click **Approve Plan** or **Start Generation**!`;

      await db.collection("messages").add({
        conversation_id: convDoc.id,
        project_id: projectId,
        user_id: user.id,
        role: "assistant",
        content: planMessage,
        attachments: [],
        agent_steps: { messageType: "project_plan", plan },
        model_used: GEMINI_DEFAULT_MODEL,
        tokens_used: 0,
        created_at: nowIso(),
      });

      const completenessStatus = computeCompletenessStatus({
        state: "AWAITING_APPROVAL",
        hasPendingQuestions: false,
        hasPlan: true,
        planApproved: false,
        hasPreview: existingFiles.length > 0,
        hasValidationErrors: false,
      });

      await upsertProjectRequirementsDoc({
        projectId,
        userId: user.id,
        conversationId: convDoc.id,
        state: "AWAITING_APPROVAL",
        completenessStatus,
        requirements: updatedReq as unknown as Record<string, unknown>,
        plan: plan as unknown as Record<string, unknown>,
      });

      return jsonOk({
        state: "AWAITING_APPROVAL",
        completenessStatus,
        requirements: updatedReq,
        questions: updatedQuestions,
        plan,
        message: planMessage,
      });
    }

    // plan_action
    const currentReq = priorReq
      ? buildBaseRequirements({
          prompt: priorReq.originalPrompt || project.name,
          projectName: project.name,
          prior: priorReq,
        })
      : buildBaseRequirements({ prompt: project.name, projectName: project.name });
    const currentPlan = (existingReqDoc?.plan ??
      buildDeterministicPlan(
        currentReq,
        existingFiles.map((f) => f.path)
      )) as ProjectSpecificationPlan;

    if (body.planAction === "attach_components") {
      const refs = (body.selectedCatalogIds ?? [])
        .map(lookupCatalogAssetById)
        .filter((x): x is CatalogAssetRef => Boolean(x));
      currentReq.selectedComponents = refs.filter((r) => r.kind === "component");
      currentReq.selectedAnimations = refs.filter((r) => r.kind === "animation");
      currentReq.selectedMotionTemplates = refs.filter((r) => r.kind === "template");
      currentPlan.recommendedComponents = currentReq.selectedComponents;
      currentPlan.recommendedAnimations = currentReq.selectedAnimations;
      currentPlan.recommendedMotionTemplates = currentReq.selectedMotionTemplates;
      currentPlan.updatedAt = nowIso();

      await upsertProjectRequirementsDoc({
        projectId,
        userId: user.id,
        conversationId: convDoc.id,
        state: existingReqDoc?.state ?? "AWAITING_APPROVAL",
        completenessStatus: existingReqDoc?.completeness_status ?? "Ready for project planning",
        requirements: currentReq as unknown as Record<string, unknown>,
        plan: currentPlan as unknown as Record<string, unknown>,
      });

      return jsonOk({
        requirements: currentReq,
        plan: currentPlan,
        message: `Updated imported Buildora library selection (${refs.length} item(s)).`,
      });
    }

    if (body.planAction === "modify") {
      await upsertProjectRequirementsDoc({
        projectId,
        userId: user.id,
        conversationId: convDoc.id,
        state: "DISCOVERY",
        completenessStatus: "Needs clarification",
        requirements: { ...currentReq, confirmed: false } as unknown as Record<string, unknown>,
        plan: { ...currentPlan, approved: false } as unknown as Record<string, unknown>,
      });
      return jsonOk({
        state: "DISCOVERY",
        completenessStatus: "Needs clarification",
        requirements: { ...currentReq, confirmed: false },
        plan: { ...currentPlan, approved: false },
        message: "No problem — describe what you want to adjust and I will update the requirements and plan.",
      });
    }

    if (body.planAction === "improve") {
      const historyContext = buildConversationHistoryContext(historyMessages, "");
      const improved = await generatePlanWithLlmFallback({
        userId: user.id,
        requirements: currentReq,
        existingFilePaths: existingFiles.map((f) => f.path),
        historyContext,
        feedback:
          body.feedback?.trim() ||
          "Strengthen architecture clarity, accessibility, mobile responsiveness, security checks, and Buildora component integration.",
      });
      const msg = "I refined your specification plan with deeper architecture, security, and Buildora component details. Review and click **Approve Plan** or **Start Generation** when ready!";
      await db.collection("messages").add({
        conversation_id: convDoc.id,
        project_id: projectId,
        user_id: user.id,
        role: "assistant",
        content: msg,
        attachments: [],
        agent_steps: { messageType: "project_plan", plan: improved },
        model_used: GEMINI_DEFAULT_MODEL,
        tokens_used: 0,
        created_at: nowIso(),
      });
      await upsertProjectRequirementsDoc({
        projectId,
        userId: user.id,
        conversationId: convDoc.id,
        state: "AWAITING_APPROVAL",
        completenessStatus: "Ready for project planning",
        requirements: currentReq as unknown as Record<string, unknown>,
        plan: improved as unknown as Record<string, unknown>,
      });
      return jsonOk({
        state: "AWAITING_APPROVAL",
        completenessStatus: "Ready for project planning",
        requirements: currentReq,
        plan: improved,
        message: msg,
      });
    }

    // approve
    const approvedPlan: ProjectSpecificationPlan = {
      ...currentPlan,
      approved: true,
      approvedAt: nowIso(),
      updatedAt: nowIso(),
    };
    const confirmedReq: ProjectRequirements = {
      ...currentReq,
      confirmed: true,
      updatedAt: nowIso(),
    };
    await upsertProjectRequirementsDoc({
      projectId,
      userId: user.id,
      conversationId: convDoc.id,
      state: "GENERATING_FILES",
      completenessStatus: "Ready for generation",
      requirements: confirmedReq as unknown as Record<string, unknown>,
      plan: approvedPlan as unknown as Record<string, unknown>,
    });

    return jsonOk({
      state: "GENERATING_FILES",
      completenessStatus: "Ready for generation",
      requirements: confirmedReq,
      plan: approvedPlan,
      message: "Plan approved! Importing selected Buildora components and starting full-stack code generation.",
    });
  } catch (err) {
    if (err instanceof Error) {
      const safe = redactSecretsInText(err.message);
      if (/JSON|parse|zod/i.test(safe) && !safe.includes("ENOENT")) {
        return handleApiError(err);
      }
    }
    return handleApiError(err);
  }
}
