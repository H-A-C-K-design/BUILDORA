import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  getLatestGenerationJob,
  getOwnedProject,
  getProjectRequirementsDoc,
  listClarificationQuestions,
  nowIso,
  type FirestoreAgentTask,
  type FirestoreConversation,
  type FirestoreMessage,
} from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const requestedConvId = searchParams.get("conversationId");

    const project = await getOwnedProject(id, user.id);
    if (!project) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const convSnap = await db
      .collection("conversations")
      .where("project_id", "==", id)
      .get();

    let convs: FirestoreConversation[] = convSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreConversation, "id">) }))
      .filter((c) => c.user_id === user.id)
      .sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""));

    let activeConv = convs.find((c) => c.id === requestedConvId) ?? convs[0];
    if (!activeConv) {
      const ts = nowIso();
      const docData: Omit<FirestoreConversation, "id"> = {
        project_id: id,
        user_id: user.id,
        title: `${project.name} · Session`,
        last_interaction_id: null,
        created_at: ts,
        updated_at: ts,
      };
      const createdRef = await db.collection("conversations").add(docData);
      activeConv = { id: createdRef.id, ...docData };
      convs = [activeConv, ...convs];
    }

    const [msgSnap, tasksSnap, reqDoc, questionDocs, latestJob] = await Promise.all([
      db.collection("messages").where("conversation_id", "==", activeConv.id).get(),
      db.collection("agent_tasks").where("project_id", "==", id).get(),
      getProjectRequirementsDoc(id, user.id),
      listClarificationQuestions(id, user.id),
      getLatestGenerationJob(id, user.id),
    ]);

    const messages = msgSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreMessage, "id">) }))
      .filter((m) => m.user_id === user.id)
      .sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));

    const agentTasks = tasksSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreAgentTask, "id">) }))
      .filter((t) => t.user_id === user.id)
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .slice(0, 25);

    const questions = questionDocs.map((q) => ({
      id: q.id.includes("__") ? q.id.split("__").slice(1).join("__") : q.id,
      batchId: q.batch_id,
      field: q.field,
      title: q.title,
      explanation: q.explanation,
      inputType: q.input_type,
      options: q.options ?? [],
      recommendedValue: q.recommended_value,
      required: q.required,
      status: q.status,
      answer: q.answer,
      createdAt: q.created_at,
    }));

    return jsonOk({
      conversations: convs,
      activeConversation: activeConv,
      messages,
      agentTasks,
      architectState: reqDoc?.state ?? (project.file_count > 0 ? "PREVIEW_READY" : "DISCOVERY"),
      completenessStatus:
        reqDoc?.completeness_status ??
        (project.file_count > 0 ? "Preview available" : "Needs clarification"),
      requirements: reqDoc?.requirements ?? null,
      plan: reqDoc?.plan ?? null,
      questions,
      latestJob,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const newConvSchema = z.object({
  title: z.string().trim().max(120).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const project = await getOwnedProject(id, user.id);
    if (!project) return jsonError("Project not found", 404);

    const body = newConvSchema.parse(await req.json().catch(() => ({})));
    const db = getAdminDb();
    const ts = nowIso();
    const docData: Omit<FirestoreConversation, "id"> = {
      project_id: id,
      user_id: user.id,
      title: body.title || `New Conversation · ${new Date().toLocaleTimeString()}`,
      last_interaction_id: null,
      created_at: ts,
      updated_at: ts,
    };
    const created = await db.collection("conversations").add(docData);

    return jsonOk({ conversation: { id: created.id, ...docData } }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
