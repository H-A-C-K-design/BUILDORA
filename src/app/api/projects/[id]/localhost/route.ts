import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import {
  getProjectLocalhostStatus,
  startProjectLocalhostServer,
  stopProjectLocalhostServer,
} from "@/lib/runtime/localhost-runner";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  action: z.enum(["start", "stop", "restart", "sync"]),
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

    const status = await getProjectLocalhostStatus({
      projectId: project.id,
      userId: user.id,
      projectName: project.name,
    });
    return jsonOk(status);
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

    const body = actionSchema.parse(await req.json());

    if (body.action === "stop") {
      const status = await stopProjectLocalhostServer({
        projectId: project.id,
        userId: user.id,
        projectName: project.name,
      });
      return jsonOk(status);
    }

    if (body.action === "restart") {
      await stopProjectLocalhostServer({
        projectId: project.id,
        userId: user.id,
        projectName: project.name,
      });
    }

    const status = await startProjectLocalhostServer({
      projectId: project.id,
      userId: user.id,
      projectName: project.name,
    });
    return jsonOk(status);
  } catch (err) {
    return handleApiError(err);
  }
}
