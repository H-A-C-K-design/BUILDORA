import { requireAuthenticatedUser } from "@/lib/auth/session";
import { listUserProjectFiles, listUserProjects } from "@/lib/db/firestore-store";
import LibraryWorkspace from "@/components/dashboard/LibraryWorkspace";

export const dynamic = "force-dynamic";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const user = await requireAuthenticatedUser();
  const { project: requestedProjectId } = await searchParams;

  const [projects, files] = await Promise.all([
    listUserProjects(user.id),
    listUserProjectFiles(user.id),
  ]);

  const validProjectId =
    requestedProjectId && projects.some((p) => p.id === requestedProjectId)
      ? requestedProjectId
      : "all";

  return (
    <LibraryWorkspace
      key={validProjectId}
      projects={projects.map((p) => ({
        id: p.id,
        name: p.name,
        framework: p.framework,
        status: p.status,
        fileCount: p.file_count ?? 0,
      }))}
      initialFiles={files.map((f) => ({
        id: f.id,
        project_id: f.project_id,
        path: f.path,
        language: f.language,
        content: f.content,
        size_bytes: f.size_bytes ?? f.content.length,
        updated_at: f.updated_at,
      }))}
      initialProjectId={validProjectId}
    />
  );
}
