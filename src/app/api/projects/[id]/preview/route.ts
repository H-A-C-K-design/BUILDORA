import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getOwnedProject, listProjectFiles } from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { bundleProjectPreview } from "@/lib/preview/bundler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode");

    const proj = await getOwnedProject(id, user.id);
    if (!proj) return jsonError("Project not found", 404);

    const files = await listProjectFiles(id, user.id);
    const result = await bundleProjectPreview(
      files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
      proj.name
    );

    if (mode === "diagnostics") {
      return jsonOk({
        success: result.success,
        errors: result.errors,
        warnings: result.warnings,
        fileCount: result.fileCount,
      });
    }

    return new Response(result.html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Frame-Options": "SAMEORIGIN",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "sandbox allow-scripts allow-forms allow-modals; frame-ancestors 'self';",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
