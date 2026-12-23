import { notFound } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/db/firestore-store";
import BuilderWorkspace from "@/components/dashboard/BuilderWorkspace";

export const dynamic = "force-dynamic";

export default async function ProjectBuilderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ prompt?: string }>;
}) {
  const user = await requireAuthenticatedUser();
  const { id } = await params;
  const { prompt } = await searchParams;

  const project = await getOwnedProject(id, user.id);
  if (!project) notFound();

  return (
    <BuilderWorkspace
      key={project.id}
      projectId={project.id}
      projectName={project.name}
      preferredModel={project.preferred_model}
      initialPrompt={prompt}
    />
  );
}
