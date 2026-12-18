import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { listUserProjects } from "@/lib/db/firestore-store";
import { handleApiError, jsonOk } from "@/lib/api/responses";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();
    if (!q) {
      return jsonOk({ projects: [], files: [], findings: [] });
    }

    const db = getAdminDb();
    const [allProjects, filesSnap, findingsSnap] = await Promise.all([
      listUserProjects(user.id),
      db.collection("project_files").where("user_id", "==", user.id).get(),
      db.collection("security_findings").where("user_id", "==", user.id).get(),
    ]);

    const projectMap = new Map(allProjects.map((p) => [p.id, p.name]));

    const projects = allProjects
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.application_type.toLowerCase().includes(q)
      )
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        name: p.name,
        application_type: p.application_type,
        framework: p.framework,
      }));

    const files = filesSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as {
          project_id: string;
          path: string;
          language: string;
          content: string;
        }),
      }))
      .filter(
        (f) => f.path.toLowerCase().includes(q) || f.content.toLowerCase().includes(q)
      )
      .slice(0, 12)
      .map((f) => ({
        id: f.id,
        project_id: f.project_id,
        project_name: projectMap.get(f.project_id) || "Project",
        path: f.path,
        language: f.language,
      }));

    const findings = findingsSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as {
          project_id: string;
          title: string;
          severity: string;
          file_path: string;
        }),
      }))
      .filter(
        (s) => s.title.toLowerCase().includes(q) || s.file_path.toLowerCase().includes(q)
      )
      .slice(0, 8);

    return jsonOk({ projects, files, findings });
  } catch (err) {
    return handleApiError(err);
  }
}
