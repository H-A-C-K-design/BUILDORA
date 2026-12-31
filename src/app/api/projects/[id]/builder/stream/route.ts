import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { nowIso, reserveUserImageQuota, type FirestoreConversation } from "@/lib/db/firestore-store";
import { handleApiError, jsonError } from "@/lib/api/responses";
import { orchestrateBuildWorkflow, type AgentName } from "@/lib/ai/agents";
import { AiConfigurationError } from "@/lib/ai/client";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { redactSecretsInText } from "@/lib/security/scanner";
import { formatCreditExhaustedMessage } from "@/lib/credits";
import {
  formatImageQuotaExhaustedMessage,
  MAX_WINDOW_IMAGES,
} from "@/lib/image-quota";
import {
  isImageAttachment,
  normalizeImageMimeType,
  stripDataUrlPrefix,
} from "@/lib/image-attachments";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED_ATTACHMENT_MIME_RE =
  /^(image\/(png|jpeg|jpg|webp|gif)|text\/(plain|markdown|csv|html|css|javascript)|application\/json)$/i;

const streamSchema = z.object({
  conversationId: z.string().min(1),
  prompt: z
    .string()
    .trim()
    .min(1, "Prompt is required")
    .max(50_000, "Prompt must be at most 50,000 characters"),
  model: z.string().trim().optional(),
  allowFailover: z.boolean().optional(),
  onlyAgent: z
    .enum(["Planner", "Frontend", "Backend", "Database", "Testing", "Security"])
    .optional(),
  promptProfile: z
    .enum(["standard", "concise", "diligent", "discuss"])
    .optional(),
  selectedCatalogIds: z.array(z.string().max(120)).max(20).optional(),
  attachments: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        mimeType: z.string().regex(ALLOWED_ATTACHMENT_MIME_RE, "Unsupported attachment MIME type"),
        textContent: z.string().max(60_000).optional(),
        base64Data: z.string().max(4_000_000).optional(),
      })
    )
    .max(MAX_WINDOW_IMAGES, `Maximum ${MAX_WINDOW_IMAGES} attachments per prompt`)
    .optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const rl = checkRateLimit({ key: `builder_stream:${user.id}`, limit: 20, windowMs: 300_000 });
    if (!rl.allowed) {
      return jsonError("Rate limit exceeded for AI builder requests. Please wait before retrying.", 429);
    }
    if (user.creditsRemaining <= 0) {
      const creditsUsed = Math.max(0, user.maxCredits - user.creditsRemaining);
      return jsonError(
        formatCreditExhaustedMessage({
          planId: user.planId,
          creditsUsed,
          maxCredits: user.maxCredits,
          nextResetAt: user.nextCreditResetAt,
        }),
        402
      );
    }
    const { id: projectId } = await context.params;
    const body = streamSchema.parse(await req.json());
    const db = getAdminDb();

    const convDoc = await db.collection("conversations").doc(body.conversationId).get();
    const conv = convDoc.exists ? (convDoc.data() as FirestoreConversation) : null;
    if (!conv || conv.project_id !== projectId || conv.user_id !== user.id) {
      return jsonError("Conversation not found", 404);
    }

    const sanitizedAttachments = (body.attachments ?? []).map((a) => {
      const normalizedMime = a.mimeType.toLowerCase().startsWith("image/")
        ? normalizeImageMimeType(a.mimeType)
        : a.mimeType;
      return {
        name: a.name,
        mimeType: normalizedMime,
        ...(a.textContent !== undefined ? { textContent: a.textContent } : {}),
        ...(a.base64Data !== undefined
          ? { base64Data: stripDataUrlPrefix(a.base64Data) }
          : {}),
      };
    });

    const imageCount = sanitizedAttachments.filter((a) => isImageAttachment(a)).length;
    if (imageCount > 0) {
      const reservation = await reserveUserImageQuota(user.id, imageCount);
      if (!reservation.allowed) {
        return jsonError(
          formatImageQuotaExhaustedMessage({
            imagesRemaining: reservation.imagesRemaining,
            requestedCount: imageCount,
            nextResetAt: reservation.nextImageResetAt,
          }),
          429
        );
      }
    }

    await db.collection("messages").add({
      conversation_id: convDoc.id,
      project_id: projectId,
      user_id: user.id,
      role: "user",
      content: body.prompt,
      attachments: sanitizedAttachments.map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
      })),
      agent_steps: {},
      model_used: null,
      tokens_used: 0,
      created_at: nowIso(),
    });

    await db.collection("projects").doc(projectId).update({
      status: "building",
      last_activity_at: nowIso(),
      updated_at: nowIso(),
    });

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };

        try {
          for await (const evt of orchestrateBuildWorkflow({
            userId: user.id,
            projectId,
            conversationId: convDoc.id,
            prompt: body.prompt,
            requestedModel: body.model,
            allowFailover: body.allowFailover,
            attachments: sanitizedAttachments,
            previousInteractionId: conv.last_interaction_id,
            onlyAgent: body.onlyAgent as AgentName | undefined,
            promptProfile: body.promptProfile,
            selectedCatalogIds: body.selectedCatalogIds,
            signal: req.signal,
          })) {
            send(evt.type, evt.data);
          }
        } catch (err) {
          const rawMsg = err instanceof Error ? redactSecretsInText(err.message) : "";
          const isSafeActionable =
            err instanceof AiConfigurationError ||
            rawMsg === "ABORTED_BY_USER" ||
            /OpenAI API|Anthropic API|Gemini|credit|quota|Rate limit|503|429|timed out|JSON|Project not found|stream/i.test(
              rawMsg
            );
          const message =
            err instanceof AiConfigurationError
              ? err.message
              : isSafeActionable || process.env.NODE_ENV !== "production"
              ? rawMsg.slice(0, 280)
              : "Builder generation failed. Switch to Gemini 3.5 Flash Lite or check Integrations.";
          const code =
            err instanceof AiConfigurationError
              ? "AI_NOT_CONFIGURED"
              : message === "ABORTED_BY_USER"
              ? "ABORTED"
              : "STREAM_ERROR";

          await db
            .collection("projects")
            .doc(projectId)
            .update({ status: "ready", updated_at: nowIso() })
            .catch(() => {});

          send("error", { message, code });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
