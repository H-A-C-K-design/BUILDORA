import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import {
  getGatewayDiagnostics,
  resolveGatewayConfig,
  startNodeGatewayDaemon,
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

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  action: z.enum([
    "start-gateway",
    "stop-gateway",
    "start-gpu",
    "start-all",
    "save-tunnel",
    "clear-tunnel",
  ]),
  model: z.enum(["buildora-web-1.5b-local", "qwen2.5-coder-7b-local"]).optional(),
  tunnelUrl: z.string().trim().optional(),
  tunnelApiKey: z.string().trim().optional(),
});

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const diagnostics = await getGatewayDiagnostics(user.id);
    const cfg = resolveGatewayConfig();
    return jsonOk({
      diagnostics,
      config: {
        ...cfg,
        gatewayPublicUrl: diagnostics.remoteTunnelUrl || cfg.gatewayPublicUrl,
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
      const normalizedOrigin = parsed.origin;
      const baseV1 = `${normalizedOrigin}/v1`;
      const encrypted = encryptSecret(
        JSON.stringify({
          url: baseV1,
          apiKey: body.tunnelApiKey || undefined,
        })
      );

      const db = getAdminDb();
      const ts = nowIso();
      await db
        .collection("integrations")
        .doc(integrationDocId(user.id, "gpu_tunnel"))
        .set({
          user_id: user.id,
          provider: "gpu_tunnel",
          status: "connected",
          account_label: normalizedOrigin,
          encrypted_credentials: encrypted,
          metadata: { url: baseV1 },
          last_verified_at: ts,
          created_at: ts,
          updated_at: ts,
        });
      results.tunnelSaved = true;
    } else if (body.action === "clear-tunnel") {
      const db = getAdminDb();
      await db
        .collection("integrations")
        .doc(integrationDocId(user.id, "gpu_tunnel"))
        .delete();
      results.tunnelCleared = true;
    } else if (cloudHost && (body.action === "start-gpu" || body.action === "start-all" || body.action === "start-gateway")) {
      results.gpuStarted = false;
      results.gpuError = `Buildora is running on ${cloudHost} cloud hosting without direct access to your PC's GPU or .gguf files. Keep 'npm run gateway:all' running on your GPU workstation, expose port 8088 via Cloudflare Tunnel, and save the HTTPS URL below.`;
    } else {
      if (body.action === "stop-gateway") {
        results.gatewayStopped = stopNodeGatewayDaemon();
      }

      if (body.action === "start-gpu" || body.action === "start-all") {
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

      if (body.action === "start-gateway" || body.action === "start-all") {
        results.gateway = await startNodeGatewayDaemon();
      }
    }

    const diagnostics = await getGatewayDiagnostics(user.id);
    return jsonOk({ ok: true, results, diagnostics });
  } catch (err) {
    return handleApiError(err);
  }
}
