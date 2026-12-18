import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getOwnedProject, listProjectFiles } from "@/lib/db/firestore-store";
import { handleApiError, jsonError } from "@/lib/api/responses";
import { createZipBuffer } from "@/lib/projects/zip";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const proj = await getOwnedProject(id, user.id);
    if (!proj) return jsonError("Project not found", 404);

    const files = await listProjectFiles(id);
    const zipBuf = createZipBuffer(files.map((f) => ({ path: f.path, content: f.content })));
    return new Response(new Uint8Array(zipBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${proj.slug}.zip"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
