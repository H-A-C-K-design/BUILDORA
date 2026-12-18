import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import {
  deleteProjectFile,
  getOwnedProject,
  listProjectFiles,
  upsertProjectFile,
} from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { detectLanguageFromPath } from "@/lib/projects/templates";
import { sanitizeRelativeProjectPath } from "@/lib/security/paths";

export const dynamic = "force-dynamic";

const upsertFileSchema = z.object({
  path: z.string().trim().min(1).max(260),
  content: z.string().max(1_000_000).default(""),
  renameFrom: z.string().trim().optional(),
});

const deleteFileSchema = z.object({
  path: z.string().trim().min(1).max(260),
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

    const files = await listProjectFiles(id, user.id);
    return jsonOk({ files });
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
    const { id } = await context.params;
    const project = await getOwnedProject(id, user.id);
    if (!project) return jsonError("Project not found", 404);

    const body = upsertFileSchema.parse(await req.json());
    let cleanPath: string;
    let renameFrom: string | undefined;
    try {
      cleanPath = sanitizeRelativeProjectPath(body.path);
      if (body.renameFrom) {
        renameFrom = sanitizeRelativeProjectPath(body.renameFrom);
      }
    } catch (e) {
      return jsonError(e instanceof Error ? e.message : "Invalid file path.", 400);
    }

    const language = detectLanguageFromPath(cleanPath);
    const bytes = Buffer.byteLength(body.content, "utf8");

    if (renameFrom && renameFrom !== cleanPath) {
      await deleteProjectFile(id, renameFrom);
    }

    await upsertProjectFile({
      projectId: id,
      userId: user.id,
      path: cleanPath,
      language,
      content: body.content,
    });

    return jsonOk({
      saved: true,
      file: { path: cleanPath, language, size_bytes: bytes },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const project = await getOwnedProject(id, user.id);
    if (!project) return jsonError("Project not found", 404);

    const body = deleteFileSchema.parse(await req.json());
    let cleanPath: string;
    try {
      cleanPath = sanitizeRelativeProjectPath(body.path);
    } catch (e) {
      return jsonError(e instanceof Error ? e.message : "Invalid file path.", 400);
    }
    await deleteProjectFile(id, cleanPath);

    return jsonOk({ deleted: true, path: cleanPath });
  } catch (err) {
    return handleApiError(err);
  }
}
