import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { listUserProjects } from "@/lib/db/firestore-store";
import BuilderWorkspace from "@/components/dashboard/BuilderWorkspace";

export const dynamic = "force-dynamic";

export default async function CodeEditorPage() {
  const user = await requireAuthenticatedUser();
  const projects = await listUserProjects(user.id);
  const project = projects[0];

  if (!project) {
    return (
      <div className="border border-[#141414]/15 bg-[#F6F4EF] p-12 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold uppercase">NO PROJECT SELECTED</h1>
        <Link
          href="/dashboard/projects/new"
          className="inline-block bg-[#6F0D10] text-white px-6 py-3 font-mono-label text-xs uppercase"
        >
          Create Project
        </Link>
      </div>
    );
  }

  return (
    <BuilderWorkspace
      key={project.id}
      projectId={project.id}
      projectName={project.name}
      preferredModel={project.preferred_model}
      editorOnly
    />
  );
}
