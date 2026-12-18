import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  deleteProjectCascade,
  getOwnedProject,
  nowIso,
} from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";

export const dynamic = "force-dynamic";

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(1000).optional(),
  preferredModel: z.string().trim().max(60).optional(),
  isFeaturedOnHome: z.boolean().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const project = await getOwnedProject(id, user.id);
    if (!project) return jsonError("Project not found", 404);
    return jsonOk({ project });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const project = await getOwnedProject(id, user.id);
    if (!project) return jsonError("Project not found", 404);

    const body = updateProjectSchema.parse(await req.json());
    const updates: Record<string, unknown> = {
      last_activity_at: nowIso(),
      updated_at: nowIso(),
    };
    if (body.name !== undefined) updates.name = body.name;
    if (body.description !== undefined) updates.description = body.description;
    if (body.preferredModel !== undefined) updates.preferred_model = body.preferredModel;
    if (body.isFeaturedOnHome !== undefined) {
      updates.is_featured_on_home = body.isFeaturedOnHome;
    }

    const db = getAdminDb();
    await db.collection("projects").doc(id).update(updates);
    const updated = await getOwnedProject(id, user.id);
    return jsonOk({ project: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const project = await getOwnedProject(id, user.id);
    if (!project) return jsonError("Project not found", 404);

    await deleteProjectCascade(id);
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
