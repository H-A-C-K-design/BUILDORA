import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import {
  getOwnedProject,
  listProjectFiles,
  setProjectLockedPaths,
} from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { sanitizeRelativeProjectPath } from "@/lib/security/paths";
import {
  detectStarterStack,
  normalizeLockedPaths,
} from "@/lib/workbench/bolt-features";

export const dynamic = "force-dynamic";

const putLocksSchema = z.union([
  z.object({
    lockedPaths: z.array(z.string().trim().min(1).max(260)).max(200),
  }),
  z.object({
    path: z.string().trim().min(1).max(260),
    locked: z.boolean(),
  }),
]);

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
    const starter = detectStarterStack(
      files.map((f) => ({ path: f.path, content: f.content.slice(0, 800) }))
    );

    return jsonOk({
      lockedPaths: normalizeLockedPaths(project.locked_paths),
      starter,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const project = await getOwnedProject(id, user.id);
    if (!project) return jsonError("Project not found", 404);

    const body = putLocksSchema.parse(await req.json());
    let nextLocks: string[];

    try {
      if ("lockedPaths" in body) {
        nextLocks = normalizeLockedPaths(
          body.lockedPaths.map((p) => sanitizeRelativeProjectPath(p))
        );
      } else {
        const cleanPath = sanitizeRelativeProjectPath(body.path);
        const current = new Set(normalizeLockedPaths(project.locked_paths));
        if (body.locked) current.add(cleanPath);
        else current.delete(cleanPath);
        nextLocks = normalizeLockedPaths(Array.from(current));
      }
    } catch (e) {
      return jsonError(e instanceof Error ? e.message : "Invalid file path.", 400);
    }

    const saved = await setProjectLockedPaths(id, user.id, nextLocks);
    return jsonOk({ lockedPaths: saved });
  } catch (err) {
    return handleApiError(err);
  }
}
