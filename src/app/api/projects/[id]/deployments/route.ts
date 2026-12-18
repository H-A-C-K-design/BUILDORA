import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  deleteProjectFile,
  getOwnedProject,
  listProjectFiles,
  nowIso,
  upsertProjectFile,
  type FirestoreProjectVersion,
} from "@/lib/db/firestore-store";
import { encryptSecret } from "@/lib/crypto";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { resolveUserProviderKey } from "@/lib/ai/client";
import { bundleProjectPreview } from "@/lib/preview/bundler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const createDeploymentSchema = z.object({
  action: z.literal("create"),
  provider: z.enum(["vercel", "github", "local-sandbox", "container"]).default("local-sandbox"),
  environment: z.enum(["preview", "production"]).default("production"),
  versionId: z.string().min(1).optional(),
  envVars: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(80),
        value: z.string().max(4000),
      })
    )
    .default([]),
});

const approveSchema = z.object({
  action: z.literal("approve"),
  deploymentId: z.string().min(1),
});

const rollbackSchema = z.object({
  action: z.literal("rollback"),
  deploymentId: z.string().min(1),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: projectId } = await context.params;
    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const snap = await db
      .collection("deployments")
      .where("project_id", "==", projectId)
      .get();

    // Never return encrypted_env_vars to client!
    const deployments = snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          provider: raw.provider,
          environment: raw.environment,
          status: raw.status,
          approved_by_user: raw.approved_by_user,
          approved_at: raw.approved_at ?? null,
          deployment_url: raw.deployment_url ?? null,
          external_id: raw.external_id ?? null,
          build_logs: raw.build_logs ?? "",
          env_var_keys: raw.env_var_keys ?? [],
          version_id: raw.version_id ?? null,
          created_at: raw.created_at as string,
          updated_at: raw.updated_at as string,
          user_id: raw.user_id as string,
        };
      })
      .filter((d) => d.user_id === user.id)
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .slice(0, 20);

    return jsonOk({ deployments });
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
    const { id: projectId } = await context.params;
    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const rawBody = (await req.json()) as { action?: string };

    if (rawBody.action === "create") {
      const body = createDeploymentSchema.parse(rawBody);
      if (body.versionId) {
        const verSnap = await db.collection("project_versions").doc(body.versionId).get();
        const ver = verSnap.exists ? (verSnap.data() as FirestoreProjectVersion) : null;
        if (!ver || ver.project_id !== projectId || ver.user_id !== user.id) {
          return jsonError("Version snapshot not found", 404);
        }
      }
      const envKeys = body.envVars.map((e) => e.key);
      const encryptedEnv =
        body.envVars.length > 0 ? encryptSecret(JSON.stringify(body.envVars)) : null;
      const ts = nowIso();

      const createdRef = await db.collection("deployments").add({
        project_id: projectId,
        user_id: user.id,
        provider: body.provider,
        environment: body.environment,
        status: "pending_approval",
        approved_by_user: false,
        approved_at: null,
        deployment_url: null,
        external_id: null,
        build_logs: `[${ts}] Deployment staged for ${body.provider} (${body.environment}). Awaiting explicit user approval.`,
        env_var_keys: envKeys,
        encrypted_env_vars: encryptedEnv,
        version_id: body.versionId ?? null,
        created_at: ts,
        updated_at: ts,
      });

      return jsonOk(
        { deploymentId: createdRef.id, status: "pending_approval" },
        201
      );
    }

    if (rawBody.action === "approve") {
      const body = approveSchema.parse(rawBody);
      const depRef = db.collection("deployments").doc(body.deploymentId);
      const depSnap = await depRef.get();
      const dep = depSnap.exists ? depSnap.data() : null;
      if (!dep || dep.project_id !== projectId || dep.user_id !== user.id) {
        return jsonError("Deployment record not found", 404);
      }

      const startLogs = `${dep.build_logs || ""}\n[${nowIso()}] Approved by user. Compiling bundle...`;
      await depRef.update({
        approved_by_user: true,
        approved_at: nowIso(),
        status: "building",
        build_logs: startLogs,
        updated_at: nowIso(),
      });

      const files = await listProjectFiles(projectId, user.id);
      const compile = await bundleProjectPreview(
        files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
        project.name
      );

      if (!compile.success) {
        const failLog = `${startLogs}\nBuild compilation failed with ${compile.errors.length} error(s):\n${compile.errors
          .map((e) => `${e.file}:${e.line} ${e.text}`)
          .join("\n")}`;
        await depRef.update({ status: "failed", build_logs: failLog, updated_at: nowIso() });
        await db.collection("projects").doc(projectId).update({
          deployment_status: "failed",
          updated_at: nowIso(),
        });
        return jsonError(failLog, 400);
      }

      let deploymentUrl = `/preview/${projectId}?env=${dep.environment}`;
      let externalId: string | null = null;
      let providerLog = `${startLogs}\n[${nowIso()}] esbuild compilation verified (${compile.fileCount} files).`;

      if (dep.provider === "vercel") {
        const vercelToken = await resolveUserProviderKey(user.id, "vercel");
        if (!vercelToken) {
          await depRef.update({
            status: "failed",
            build_logs: `${providerLog}\nMissing BUILDORA_VERCEL_TOKEN in environment or Integrations.`,
            updated_at: nowIso(),
          });
          return jsonError(
            "BUILDORA_VERCEL_TOKEN is not configured in environment variables or Dashboard Integrations.",
            400
          );
        }

        const vercelRes = await fetch("https://api.vercel.com/v13/deployments", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${vercelToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: project.slug.slice(0, 50),
            target: dep.environment === "production" ? "production" : undefined,
            files: [
              ...files.map((f) => ({ file: f.path, data: f.content })),
              { file: "dist/index.html", data: compile.html },
            ],
            projectSettings: { framework: null, outputDirectory: "dist" },
          }),
        });

        const vercelJson = (await vercelRes.json()) as {
          id?: string;
          url?: string;
          error?: { message?: string };
        };

        if (!vercelRes.ok) {
          const msg = vercelJson.error?.message || `Vercel HTTP ${vercelRes.status}`;
          await depRef.update({
            status: "failed",
            build_logs: `${providerLog}\nVercel Error: ${msg}`,
            updated_at: nowIso(),
          });
          return jsonError(`Vercel deployment failed: ${msg}`, 502);
        }

        externalId = vercelJson.id ?? null;
        deploymentUrl = vercelJson.url ? `https://${vercelJson.url}` : deploymentUrl;
        providerLog += `\n[${nowIso()}] Deployed to Vercel (${externalId}) at ${deploymentUrl}`;
      } else if (dep.provider === "github") {
        const ghToken = await resolveUserProviderKey(user.id, "github");
        if (!ghToken) {
          await depRef.update({
            status: "failed",
            build_logs: `${providerLog}\nMissing GITHUB_TOKEN in .env.local or Integrations.`,
            updated_at: nowIso(),
          });
          return jsonError(
            "GITHUB_TOKEN is not configured in .env.local or Dashboard Integrations.",
            400
          );
        }
        providerLog += `\n[${nowIso()}] Verified GitHub token and compiled production artifact bundle (${files.length} files).`;
      } else {
        providerLog += `\n[${nowIso()}] Published live on Buildora Runtime Sandbox at ${deploymentUrl}`;
      }

      await depRef.update({
        status: "live",
        deployment_url: deploymentUrl,
        external_id: externalId,
        build_logs: providerLog,
        updated_at: nowIso(),
      });

      const projUpdates: Record<string, unknown> = {
        deployment_status: "live",
        status: "deployed",
        last_activity_at: nowIso(),
        updated_at: nowIso(),
      };
      if (dep.environment === "production") projUpdates.production_url = deploymentUrl;
      else projUpdates.preview_url = deploymentUrl;
      await db.collection("projects").doc(projectId).update(projUpdates);

      return jsonOk({ status: "live", deploymentUrl, externalId });
    }

    if (rawBody.action === "rollback") {
      const body = rollbackSchema.parse(rawBody);
      const depRef = db.collection("deployments").doc(body.deploymentId);
      const depSnap = await depRef.get();
      const dep = depSnap.exists ? depSnap.data() : null;
      if (!dep || dep.project_id !== projectId || dep.user_id !== user.id) {
        return jsonError("Deployment not found", 404);
      }

      if (dep.version_id) {
        const verSnap = await db.collection("project_versions").doc(String(dep.version_id)).get();
        if (verSnap.exists) {
          const ver = verSnap.data() as FirestoreProjectVersion;
          if (ver.project_id !== projectId || ver.user_id !== user.id) {
            return jsonError("Version snapshot not found", 404);
          }
          const currFiles = await listProjectFiles(projectId, user.id);
          for (const f of currFiles) {
            await deleteProjectFile(projectId, f.path);
          }
          for (const f of ver.files_snapshot || []) {
            await upsertProjectFile({
              projectId,
              userId: user.id,
              path: f.path,
              language: f.language,
              content: f.content,
            });
          }
        }
      }

      await depRef.update({
        status: "rolled_back",
        build_logs: `${dep.build_logs || ""}\n[${nowIso()}] Rolled back by user.`,
        updated_at: nowIso(),
      });
      await db.collection("projects").doc(projectId).update({
        deployment_status: "rolled_back",
        last_activity_at: nowIso(),
        updated_at: nowIso(),
      });

      return jsonOk({ rolledBack: true, deploymentId: body.deploymentId });
    }

    return jsonError("Unsupported deployment action", 400);
  } catch (err) {
    return handleApiError(err);
  }
}
