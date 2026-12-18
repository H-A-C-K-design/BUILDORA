import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getOwnedProject, listProjectFiles } from "@/lib/db/firestore-store";
import { bundleProjectPreview } from "@/lib/preview/bundler";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function StandalonePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuthenticatedUser().catch(() => null);
  const { id } = await params;

  if (!user) {
    return (
      <div className="min-h-screen bg-[#EFECE6] text-[#141414] flex items-center justify-center p-8">
        <div className="border border-[#141414]/20 bg-[#F6F4EF] p-8 max-w-md space-y-4">
          <h1 className="font-display text-3xl font-bold uppercase">Authentication Required</h1>
          <p className="text-sm text-[#4A4843]">
            Private project previews are protected. Sign in to view this Buildora application preview.
          </p>
          <Link
            href="/login"
            className="inline-block bg-[#6F0D10] text-[#EFECE6] px-5 py-2.5 font-mono-label text-xs uppercase tracking-widest"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const project = await getOwnedProject(id, user.id);
  if (!project) {
    return (
      <div className="min-h-screen bg-[#EFECE6] text-[#141414] flex items-center justify-center p-8">
        <div className="border border-[#141414]/20 bg-[#F6F4EF] p-8 max-w-md space-y-4">
          <h1 className="font-display text-3xl font-bold uppercase">Preview Not Found</h1>
          <Link href="/dashboard" className="text-xs font-mono-label underline text-[#6F0D10]">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const files = await listProjectFiles(id, user.id);
  const bundled = await bundleProjectPreview(
    files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
    project.name
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-[#141414]">
      <div className="h-10 bg-[#0D343E] text-[#EFECE6] px-4 flex items-center justify-between text-xs font-mono-label border-b border-white/15">
        <div className="flex items-center gap-3">
          <span className="font-wordmark text-[11px]">BUILDORA</span>
          <span className="text-white/60">/ LIVE SANDBOX PREVIEW · {project.name}</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/dashboard/projects/${project.id}/builder`}
            className="px-2.5 py-1 border border-white/25 hover:bg-white hover:text-[#141414] transition-colors uppercase text-[10px]"
          >
            Back to Builder
          </Link>
        </div>
      </div>
      <iframe
        srcDoc={bundled.html}
        title={`${project.name} Standalone Preview`}
        sandbox="allow-scripts allow-forms allow-modals"
        className="flex-1 w-full bg-white border-0"
      />
    </div>
  );
}
