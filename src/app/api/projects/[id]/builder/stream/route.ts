import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { nowIso, type FirestoreConversation } from "@/lib/db/firestore-store";
import { handleApiError, jsonError } from "@/lib/api/responses";
import { orchestrateBuildWorkflow, type AgentName } from "@/lib/ai/agents";
import { AiConfigurationError } from "@/lib/ai/client";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const streamSchema = z.object({
  conversationId: z.string().min(1),
  prompt: z.string().trim().min(1, "Prompt is required").max(16_000),
  model: z.string().trim().optional(),
  onlyAgent: z
    .enum(["Planner", "Frontend", "Backend", "Database", "Testing", "Security"])
    .optional(),
  attachments: z
    .array(
      z.object({
        name: z.string(),
        mimeType: z.string(),
        textContent: z.string().optional(),
        base64Data: z.string().optional(),
      })
    )
    .optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: projectId } = await context.params;
    const body = streamSchema.parse(await req.json());
    const db = getAdminDb();

    const convDoc = await db.collection("conversations").doc(body.conversationId).get();
    const conv = convDoc.exists ? (convDoc.data() as FirestoreConversation) : null;
    if (!conv || conv.project_id !== projectId || conv.user_id !== user.id) {
      return jsonError("Conversation not found", 404);
    }

    await db.collection("messages").add({
      conversation_id: convDoc.id,
      project_id: projectId,
      user_id: user.id,
      role: "user",
      content: body.prompt,
      attachments: (body.attachments ?? []).map((a) => ({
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
            attachments: body.attachments,
            previousInteractionId: conv.last_interaction_id,
            onlyAgent: body.onlyAgent as AgentName | undefined,
            signal: req.signal,
          })) {
            send(evt.type, evt.data);
          }
        } catch (err) {
          const message =
            err instanceof AiConfigurationError
              ? err.message
              : err instanceof Error
              ? err.message
              : "Builder stream failed";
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
