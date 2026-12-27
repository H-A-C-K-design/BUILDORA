import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  createProjectVersionSnapshot,
  listUserProjects,
  nowIso,
  upsertProjectFile,
} from "@/lib/db/firestore-store";
import { handleApiError, jsonOk } from "@/lib/api/responses";
import {
  STARTER_TEMPLATES,
  detectLanguageFromPath,
} from "@/lib/projects/templates";
import { resolveUserProviderKey } from "@/lib/ai/client";
import { GEMINI_DEFAULT_MODEL } from "@/lib/ai/models";
import { sanitizeRelativeProjectPath, validateGithubRepoUrl } from "@/lib/security/paths";

export const dynamic = "force-dynamic";

const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters").max(80),
  description: z.string().trim().max(2000).default(""),
  applicationType: z.enum([
    "Business Website",
    "Portfolio",
    "E-commerce",
    "SaaS Platform",
    "Admin Dashboard",
    "Educational Platform",
    "Cybersecurity Platform",
    "Custom Application",
  ]),
  framework: z.string().trim().min(2).max(60).default("Next.js (TypeScript)"),
  preferredModel: z.string().trim().min(2).max(60).default(GEMINI_DEFAULT_MODEL),
  databasePreference: z.string().trim().min(2).max(60).default("Firebase Firestore"),
  authRequired: z.boolean().default(true),
  creationSource: z.enum(["prompt", "github", "upload", "template"]).default("prompt"),
  initialPrompt: z
    .string()
    .trim()
    .max(50_000, "Prompt must be at most 50,000 characters")
    .optional(),
  templateId: z.string().trim().optional(),
  githubRepoUrl: z.string().trim().optional(),
  uploadedFiles: z
    .array(
      z.object({
        path: z.string().trim().min(1).max(260),
        content: z.string().max(400_000),
      })
    )
    .optional(),
});

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "project"}-${Math.random().toString(36).slice(2, 7)}`;
}

async function fetchGithubRepoFiles(
  repoUrl: string,
  githubToken: string | null
): Promise<Array<{ path: string; content: string }>> {
  const { owner, repo } = validateGithubRepoUrl(repoUrl);

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Buildora-AI-Studio",
  };
  if (githubToken) headers.Authorization = `Bearer ${githubToken}`;

  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);

  const repoMetaRes = await fetch(
    `https://api.github.com/repos/${encodedOwner}/${encodedRepo}`,
    { headers }
  );
  if (!repoMetaRes.ok) {
    throw new Error(`Unable to read GitHub repository (HTTP ${repoMetaRes.status}).`);
  }
  const meta = (await repoMetaRes.json()) as { default_branch?: string };
  const branch = meta.default_branch || "main";

  const treeRes = await fetch(
    `https://api.github.com/repos/${encodedOwner}/${encodedRepo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers }
  );
  if (!treeRes.ok) {
    throw new Error(`Failed to fetch repository tree (HTTP ${treeRes.status}).`);
  }
  const treeData = (await treeRes.json()) as {
    tree?: Array<{ path: string; type: string; size?: number }>;
  };

  const allowedExtensions = /\.(ts|tsx|js|jsx|json|css|html|sql|md|py|rules)$/i;
  const candidateFiles = (treeData.tree ?? [])
    .filter((entry) => {
      if (
        entry.type !== "blob" ||
        (entry.size ?? 0) >= 200_000 ||
        !allowedExtensions.test(entry.path) ||
        entry.path.includes("node_modules/") ||
        entry.path.startsWith(".git/")
      ) {
        return false;
      }
      try {
        sanitizeRelativeProjectPath(entry.path);
        return true;
      } catch {
        return false;
      }
    })
    .slice(0, 35);

  const files: Array<{ path: string; content: string }> = [];
  for (const item of candidateFiles) {
    const cleanPath = sanitizeRelativeProjectPath(item.path);
    const encodedPath = cleanPath.split("/").map(encodeURIComponent).join("/");
    const rawRes = await fetch(
      `https://raw.githubusercontent.com/${encodedOwner}/${encodedRepo}/${encodeURIComponent(branch)}/${encodedPath}`,
      { headers: githubToken ? { Authorization: `Bearer ${githubToken}` } : undefined }
    );
    if (rawRes.ok) {
      files.push({ path: cleanPath, content: await rawRes.text() });
    }
  }
  return files;
}

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const projects = await listUserProjects(user.id);
    return jsonOk({
      projects: projects.map((p) => ({
        ...p,
        owner_name: p.owner_name || user.fullName,
        fileCount: p.file_count ?? 0,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const body = createProjectSchema.parse(await req.json());
    const slug = slugify(body.name);
    const db = getAdminDb();

    let seedFiles: Array<{ path: string; language: string; content: string }> = [];
    if (body.creationSource === "template") {
      const tpl =
        STARTER_TEMPLATES.find((t) => t.id === body.templateId) ??
        STARTER_TEMPLATES[0];
      seedFiles = tpl.files;
    } else if (body.creationSource === "upload" && body.uploadedFiles?.length) {
      seedFiles = body.uploadedFiles.slice(0, 50).map((f) => {
        const cleanPath = sanitizeRelativeProjectPath(f.path);
        return {
          path: cleanPath,
          language: detectLanguageFromPath(cleanPath),
          content: f.content,
        };
      });
    } else if (body.creationSource === "github" && body.githubRepoUrl) {
      const ghToken = await resolveUserProviderKey(user.id, "github");
      const imported = await fetchGithubRepoFiles(body.githubRepoUrl, ghToken);
      seedFiles = imported.map((f) => ({
        path: f.path,
        language: detectLanguageFromPath(f.path),
        content: f.content,
      }));
    }

    const ts = nowIso();
    const projRef = db.collection("projects").doc();
    const projectId = projRef.id;

    await projRef.set({
      user_id: user.id,
      owner_name: user.fullName,
      name: body.name,
      slug,
      description: body.description,
      application_type: body.applicationType,
      framework: body.framework,
      preferred_model: body.preferredModel,
      database_preference: body.databasePreference,
      auth_required: body.authRequired,
      creation_source: body.creationSource,
      source_repo_url: body.githubRepoUrl ?? null,
      status: seedFiles.length > 0 ? "ready" : "draft",
      deployment_status: "not_deployed",
      preview_url: `/preview/${projectId}`,
      production_url: null,
      is_featured_on_home: false,
      file_count: seedFiles.length,
      last_activity_at: ts,
      created_at: ts,
      updated_at: ts,
    });

    for (const file of seedFiles) {
      await upsertProjectFile({
        projectId,
        userId: user.id,
        path: file.path,
        language: file.language,
        content: file.content,
      });
    }

    if (seedFiles.length > 0) {
      await createProjectVersionSnapshot({
        projectId,
        userId: user.id,
        label: "v1 · Initial Seed",
        commitMessage: `Initial ${body.creationSource} creation`,
        snapshotType: "manual",
        files: seedFiles,
      });
    }

    const convRef = await db.collection("conversations").add({
      project_id: projectId,
      user_id: user.id,
      title: `${body.name} · Builder Session`,
      last_interaction_id: null,
      created_at: ts,
      updated_at: ts,
    });

    return jsonOk(
      {
        project: {
          id: projectId,
          name: body.name,
          slug,
          conversationId: convRef.id,
          initialPrompt: body.initialPrompt ?? null,
        },
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
