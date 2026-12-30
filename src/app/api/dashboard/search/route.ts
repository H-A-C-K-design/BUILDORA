import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { listUserProjects } from "@/lib/db/firestore-store";
import { handleApiError, jsonOk } from "@/lib/api/responses";

export const dynamic = "force-dynamic";

const searchCache = new Map<
  string,
  {
    expiresAt: number;
    projects: Array<{ id: string; name: string; description: string; application_type: string; framework: string }>;
    files: Array<{ id: string; project_id: string; project_name: string; path: string; language: string }>;
    findings: Array<{ id: string; project_id: string; title: string; severity: string; file_path: string }>;
  }
>();

export async function GET(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();
    if (!q) {
      return jsonOk({ projects: [], files: [], findings: [] });
    }

    let snapshot = searchCache.get(user.id);
    if (!snapshot || Date.now() >= snapshot.expiresAt) {
      const db = getAdminDb();
      const [allProjects, filesSnap, findingsSnap] = await Promise.all([
        listUserProjects(user.id),
        db
          .collection("project_files")
          .where("user_id", "==", user.id)
          .select("project_id", "path", "language")
          .limit(120)
          .get(),
        db
          .collection("security_findings")
          .where("user_id", "==", user.id)
          .select("project_id", "title", "severity", "file_path")
          .limit(80)
          .get(),
      ]);

      const projectMap = new Map(allProjects.map((p) => [p.id, p.name]));
      snapshot = {
        expiresAt: Date.now() + 45_000,
        projects: allProjects.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          application_type: p.application_type,
          framework: p.framework,
        })),
        files: filesSnap.docs.map((d) => {
          const data = d.data() as {
            project_id: string;
            path: string;
            language: string;
          };
          return {
            id: d.id,
            project_id: data.project_id,
            project_name: projectMap.get(data.project_id) || "Project",
            path: data.path,
            language: data.language,
          };
        }),
        findings: findingsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as {
            project_id: string;
            title: string;
            severity: string;
            file_path: string;
          }),
        })),
      };
      searchCache.set(user.id, snapshot);
    }

    const projects = snapshot.projects
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.application_type.toLowerCase().includes(q)
      )
      .slice(0, 8)
      .map(({ id, name, application_type, framework }) => ({
        id,
        name,
        application_type,
        framework,
      }));

    const files = snapshot.files
      .filter((f) => f.path.toLowerCase().includes(q) || f.project_name.toLowerCase().includes(q))
      .slice(0, 12);

    const findings = snapshot.findings
      .filter(
        (s) => s.title.toLowerCase().includes(q) || s.file_path.toLowerCase().includes(q)
      )
      .slice(0, 8);

    return jsonOk({ projects, files, findings });
  } catch (err) {
    return handleApiError(err);
  }
}
