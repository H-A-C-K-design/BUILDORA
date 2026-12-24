import { NextResponse } from "next/server";
import { verifyApiKeyRequest } from "@/lib/security/api-keys";
import { resolveGatewayConfig } from "@/lib/gateway/runtime";
import { resolveUserGpuTunnel } from "@/lib/ai/gpu-tunnel";
import { isServerlessRuntime } from "@/lib/ai/local-runtime";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-API-Key",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: Request) {
  if (req.headers.get("x-buildora-proxy-hop")) {
    return NextResponse.json(
      { error: { message: "Proxy loop detected.", type: "server_error" } },
      { status: 508, headers: CORS_HEADERS }
    );
  }

  const auth = await verifyApiKeyRequest({
    headers: req.headers,
    recordUsage: false,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: { message: auth.error, type: "authentication_error" } },
      { status: auth.status, headers: CORS_HEADERS }
    );
  }

  const { gpuUpstreamUrl } = resolveGatewayConfig();
  const savedTunnel = isServerlessRuntime()
    ? await resolveUserGpuTunnel(auth.credential.user_id)
    : null;
  const modelsEndpoint = savedTunnel?.baseUrl
    ? `${savedTunnel.baseUrl}/models`
    : gpuUpstreamUrl
    ? `${gpuUpstreamUrl}/v1/models`
    : "";

  const allowed = auth.credential.allowed_models;
  const fallbackList =
    allowed.includes("*")
      ? ["buildora-web-1.5b-local", "qwen2.5-coder-7b-local"]
      : allowed;

  if (modelsEndpoint) {
    try {
      const headers: Record<string, string> = { "X-Buildora-Proxy-Hop": "1" };
      if (savedTunnel?.apiKey) headers.Authorization = `Bearer ${savedTunnel.apiKey}`;
      const upstreamRes = await fetch(modelsEndpoint, {
        cache: "no-store",
        headers,
        signal: AbortSignal.timeout(3000),
      });
      if (upstreamRes.ok) {
        const json = (await upstreamRes.json()) as {
          data?: Array<{ id?: string; [k: string]: unknown }>;
        };
        const items = (json.data ?? []).filter(
          (m) => allowed.includes("*") || (m.id && allowed.includes(m.id))
        );
        return NextResponse.json(
          {
            object: "list",
            data: items,
            allowed_models: fallbackList,
            gpu_status: "online",
          },
          { headers: CORS_HEADERS }
        );
      }
    } catch {
      // Upstream offline right now; fall back to allowed model list
    }
  }

  return NextResponse.json(
    {
      object: "list",
      data: fallbackList.map((id) => ({
        id,
        object: "model",
        owned_by: "buildora-gpu",
      })),
      allowed_models: fallbackList,
      gpu_status: "standby",
    },
    { headers: CORS_HEADERS }
  );
}
