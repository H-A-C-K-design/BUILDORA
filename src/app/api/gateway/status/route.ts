import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/api/responses";
import {
  getGatewayDiagnostics,
  resolveGatewayConfig,
  startNodeGatewayDaemon,
  stopNodeGatewayDaemon,
} from "@/lib/gateway/runtime";
import { ensureLocalCustomLlmReady, LocalLlmRuntimeError } from "@/lib/ai/local-runtime";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  action: z.enum(["start-gateway", "stop-gateway", "start-gpu", "start-all"]),
  model: z.enum(["buildora-web-1.5b-local", "qwen2.5-coder-7b-local"]).optional(),
});

export async function GET() {
  try {
    await requireAuthenticatedUser();
    const diagnostics = await getGatewayDiagnostics();
    const cfg = resolveGatewayConfig();
    return jsonOk({
      diagnostics,
      config: cfg,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAuthenticatedUser();
    const body = actionSchema.parse(await req.json());
    const targetModel = body.model ?? "buildora-web-1.5b-local";
    const { gpuUpstreamUrl } = resolveGatewayConfig();

    const results: Record<string, unknown> = {};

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

    const diagnostics = await getGatewayDiagnostics();
    return jsonOk({ ok: true, results, diagnostics });
  } catch (err) {
    return handleApiError(err);
  }
}
