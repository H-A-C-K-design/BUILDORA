import { requireAuthenticatedUser } from "@/lib/auth/session";
import { listUserProjects } from "@/lib/db/firestore-store";
import { handleApiError, jsonOk } from "@/lib/api/responses";
import {
  getProjectLocalhostStatus,
  isLocalhostExecutionSupported,
} from "@/lib/runtime/localhost-runner";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const env = isLocalhostExecutionSupported();
    const projects = await listUserProjects(user.id);

    const statuses = await Promise.all(
      projects.map((p) =>
        getProjectLocalhostStatus({
          projectId: p.id,
          userId: user.id,
          projectName: p.name,
        })
      )
    );

    return jsonOk({
      supported: env.supported,
      reason: env.reason,
      projects: statuses,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
