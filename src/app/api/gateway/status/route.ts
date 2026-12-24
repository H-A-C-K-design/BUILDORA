import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import {
  getGatewayDiagnostics,
  resolveGatewayConfig,
  startCloudflaredTunnelDaemon,
  startNodeGatewayDaemon,
  stopCloudflaredTunnelDaemon,
  stopNodeGatewayDaemon,
} from "@/lib/gateway/runtime";
import {
  ensureLocalCustomLlmReady,
  getCloudHostPlatform,
  LocalLlmRuntimeError,
} from "@/lib/ai/local-runtime";
import { getAdminDb } from "@/lib/firebase/admin";
import { integrationDocId, nowIso } from "@/lib/db/firestore-store";
import { encryptSecret } from "@/lib/crypto";
import { assertSafeExternalHttpUrl } from "@/lib/security/network";
import { createPartnerApiKey } from "@/lib/security/api-keys";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  action: z.enum([
    "start-gateway",
    "stop-gateway",
    "start-gpu",
    "start-all",
    "save-tunnel",
    "clear-tunnel",
    "start-tunnel",
    "stop-tunnel",
  ]),
  model: z.enum(["buildora-web-1.5b-local", "qwen2.5-coder-7b-local"]).optional(),
  tunnelUrl: z.string().trim().optional(),
  tunnelApiKey: z.string().trim().optional(),
  cloudflareToken: z.string().trim().optional(),
  cloudflarePublicUrl: z.string().trim().optional(),
});

async function saveEncryptedTunnel(opts: {
  userId: string;
  originUrl: string;
  apiKey?: string;
}): Promise<string> {
  const baseV1 = `${opts.originUrl.replace(/\/+$/, "").replace(/\/v1\/?$/, "")}/v1`;
  let effectiveKey = opts.apiKey?.trim();
  if (!effectiveKey) {
    const created = await createPartnerApiKey({
      userId: opts.userId,
      label: "Render Cloud Bridge (Auto)",
      partnerName: "Buildora Cloud",
      allowedModels: ["*"],
      rateLimitRpm: 120,
    });
    effectiveKey = created.rawKey;
  }

  const encrypted = encryptSecret(
    JSON.stringify({
      url: baseV1,
      apiKey: effectiveKey,
    })
  );

  const db = getAdminDb();
  const ts = nowIso();
  await db
    .collection("integrations")
    .doc(integrationDocId(opts.userId, "gpu_tunnel"))
    .set({
      user_id: opts.userId,
      provider: "gpu_tunnel",
      status: "connected",
      account_label: opts.originUrl,
      encrypted_credentials: encrypted,
      metadata: { url: baseV1 },
      last_verified_at: ts,
      created_at: ts,
      updated_at: ts,
    });
  return `${baseV1}`;
}

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const diagnostics = await getGatewayDiagnostics(user.id);
    const cfg = resolveGatewayConfig();
    return jsonOk({
      diagnostics,
      config: {
        ...cfg,
        gatewayPublicUrl:
          diagnostics.remoteTunnelUrl ||
          (diagnostics.localTunnelUrl ? `${diagnostics.localTunnelUrl}/v1` : cfg.gatewayPublicUrl),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const body = actionSchema.parse(await req.json());
    const targetModel = body.model ?? "buildora-web-1.5b-local";
    const { gpuUpstreamUrl } = resolveGatewayConfig();
    const cloudHost = getCloudHostPlatform();

    const results: Record<string, unknown> = {};

    if (body.action === "save-tunnel") {
      if (!body.tunnelUrl) {
        return jsonError("Tunnel HTTPS URL is required.", 400);
      }
      const parsed = await assertSafeExternalHttpUrl(body.tunnelUrl);
      results.tunnelSaved = await saveEncryptedTunnel({
        userId: user.id,
        originUrl: parsed.origin,
        apiKey: body.tunnelApiKey,
      });
    } else if (body.action === "clear-tunnel") {
      const db = getAdminDb();
      await db
        .collection("integrations")
        .doc(integrationDocId(user.id, "gpu_tunnel"))
        .delete();
      results.tunnelCleared = true;
    } else if (
      cloudHost &&
      (body.action === "start-gpu" ||
        body.action === "start-all" ||
        body.action === "start-gateway" ||
        body.action === "start-tunnel")
    ) {
      results.gpuStarted = false;
      results.gpuError = `Buildora is running on ${cloudHost} cloud hosting without direct access to your PC's GPU or .gguf files. Keep 'npm run gateway:all' + 'npm run gateway:tunnel' running on your GPU workstation and link the HTTPS URL below.`;
    } else {
      if (body.action === "stop-gateway") {
        results.gatewayStopped = stopNodeGatewayDaemon();
      }
      if (body.action === "stop-tunnel") {
        results.tunnelStopped = stopCloudflaredTunnelDaemon();
      }

      if (body.action === "start-gpu" || body.action === "start-all" || body.action === "start-tunnel") {
        try {
          await ensureLocalCustomLlmReady({
            baseUrl: `${gpuUpstreamUrl}/v1`,
            requestedModel: targetModel,
            modelName: targetModel,
          });
          results.gpuStarted = true;
        } catch (err) {
          results.gpuStarted = false;
          results.gpuError =
            err instanceof LocalLlmRuntimeError
              ? err.message
              : "Failed to start local GPU server.";
        }
      }

      if (body.action === "start-gateway" || body.action === "start-all" || body.action === "start-tunnel") {
        results.gateway = await startNodeGatewayDaemon();
      }

      if (body.action === "start-tunnel") {
        let publicOrigin: string | undefined;
        if (body.cloudflarePublicUrl) {
          const parsedPublic = await assertSafeExternalHttpUrl(body.cloudflarePublicUrl);
          publicOrigin = parsedPublic.origin;
        }
        const t = await startCloudflaredTunnelDaemon({
          token: body.cloudflareToken,
          publicUrl: publicOrigin,
        });
        results.tunnel = t;
        if (t.started && t.url && t.url.startsWith("https://")) {
          await saveEncryptedTunnel({
            userId: user.id,
            originUrl: t.url,
          });
        } else if (t.error) {
          results.gpuError = t.error;
        }
      }
    }

    const diagnostics = await getGatewayDiagnostics(user.id);
    return jsonOk({ ok: true, results, diagnostics });
  } catch (err) {
    return handleApiError(err);
  }
}
