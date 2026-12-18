import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  createProjectVersionSnapshot,
  deleteProjectFile,
  getOwnedProject,
  listProjectFiles,
  listProjectVersions,
  nowIso,
  upsertProjectFile,
  type FirestoreProjectVersion,
} from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";

export const dynamic = "force-dynamic";

const createVersionSchema = z.object({
  action: z.literal("snapshot"),
  label: z.string().trim().min(1).max(80).default("Manual Save Point"),
  commitMessage: z.string().trim().max(300).default(""),
});

const restoreSchema = z.object({
  action: z.literal("restore"),
  versionId: z.string().min(1),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: projectId } = await context.params;
    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);

    const versions = await listProjectVersions(projectId, user.id);
    return jsonOk({ versions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: projectId } = await context.params;
    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const rawBody = (await req.json()) as { action?: string };

    if (rawBody.action === "snapshot") {
      const body = createVersionSchema.parse(rawBody);
      const version = await createProjectVersionSnapshot({
        projectId,
        userId: user.id,
        label: body.label,
        commitMessage: body.commitMessage,
        snapshotType: "manual",
      });
      return jsonOk({ version }, 201);
    }

    if (rawBody.action === "restore") {
      const body = restoreSchema.parse(rawBody);
      const verSnap = await db.collection("project_versions").doc(body.versionId).get();
      if (!verSnap.exists) return jsonError("Version snapshot not found", 404);
      const target = verSnap.data() as Omit<FirestoreProjectVersion, "id">;
      if (target.project_id !== projectId || target.user_id !== user.id) {
        return jsonError("Version snapshot not found", 404);
      }

      // Preserve current workspace files before restoring
      const backup = await createProjectVersionSnapshot({
        projectId,
        userId: user.id,
        label: `Pre-restore safety snapshot`,
        commitMessage: `Automatic backup before restoring v${target.version_number} (${target.label})`,
        snapshotType: "restore",
      });

      const currFiles = await listProjectFiles(projectId, user.id);
      for (const f of currFiles) {
        await deleteProjectFile(projectId, f.path);
      }
      for (const f of target.files_snapshot || []) {
        await upsertProjectFile({
          projectId,
          userId: user.id,
          path: f.path,
          language: f.language,
          content: f.content,
        });
      }

      await db.collection("projects").doc(projectId).update({
        last_activity_at: nowIso(),
        updated_at: nowIso(),
      });

      return jsonOk({
        restored: true,
        restoredVersion: target.version_number,
        backupVersion: backup.version_number,
      });
    }

    return jsonError("Unsupported version action", 400);
  } catch (err) {
    return handleApiError(err);
  }
}
