import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { listUserProjects } from "@/lib/db/firestore-store";
import BuilderWorkspace from "@/components/dashboard/BuilderWorkspace";

export const dynamic = "force-dynamic";

export default async function DefaultBuilderPage() {
  const user = await requireAuthenticatedUser();
  const projects = await listUserProjects(user.id);
  const project = projects[0];

  if (!project) {
    return (
      <div className="border border-[#141414]/15 bg-[#F6F4EF] p-12 text-center space-y-4">
        <p className="font-mono-label text-[10px] uppercase tracking-[0.18em] text-[#6F0D10]">
          / AI WEBSITE BUILDER
        </p>
        <h1 className="font-display text-3xl font-bold uppercase">
          CREATE A PROJECT TO LAUNCH THE BUILDER
        </h1>
        <p className="text-xs text-[#5C5953]">
          The 3-panel AI Website Builder persists generated source files, versions, and previews to
          Cloud Firestore.
        </p>
        <Link
          href="/dashboard/projects/new"
          className="inline-block bg-[#6F0D10] text-white px-6 py-3 font-mono-label text-xs uppercase tracking-[0.14em]"
        >
          Create New Project →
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
    />
  );
}
