import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  getOwnedProject,
  listProjectFiles,
  nowIso,
  upsertProjectFile,
} from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const orig = await getOwnedProject(id, user.id);
    if (!orig) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const newName = `${orig.name} (Copy)`;
    const newSlug = `${newName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    const ts = nowIso();

    const dupRef = db.collection("projects").doc();
    const dupId = dupRef.id;
    const origFiles = await listProjectFiles(id);

    await dupRef.set({
      user_id: user.id,
      owner_name: user.fullName,
      name: newName,
      slug: newSlug,
      description: orig.description,
      application_type: orig.application_type,
      framework: orig.framework,
      preferred_model: orig.preferred_model,
      database_preference: orig.database_preference,
      auth_required: orig.auth_required,
      creation_source: "template",
      source_repo_url: null,
      status: orig.status,
      deployment_status: "not_deployed",
      preview_url: `/preview/${dupId}`,
      production_url: null,
      is_featured_on_home: orig.is_featured_on_home,
      file_count: origFiles.length,
      last_activity_at: ts,
      created_at: ts,
      updated_at: ts,
    });

    for (const f of origFiles) {
      await upsertProjectFile({
        projectId: dupId,
        userId: user.id,
        path: f.path,
        language: f.language,
        content: f.content,
      });
    }

    await db.collection("conversations").add({
      project_id: dupId,
      user_id: user.id,
      title: `${newName} · Builder Session`,
      last_interaction_id: null,
      created_at: ts,
      updated_at: ts,
    });

    return jsonOk({ project: { id: dupId, name: newName } }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
