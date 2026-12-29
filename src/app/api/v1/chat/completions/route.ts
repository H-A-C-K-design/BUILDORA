import { NextResponse } from "next/server";
import { verifyApiKeyRequest } from "@/lib/security/api-keys";
import { resolveGatewayConfig } from "@/lib/gateway/runtime";
import { resolveUserGpuTunnel } from "@/lib/ai/gpu-tunnel";
import {
  ensureLocalCustomLlmReady,
  isServerlessRuntime,
  LocalLlmRuntimeError,
} from "@/lib/ai/local-runtime";
import { applyPositiveApiSystemPrompt } from "@/lib/ai/prompt-context";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-API-Key",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  if (req.headers.get("x-buildora-proxy-hop")) {
    return NextResponse.json(
      { error: { message: "Proxy loop detected.", type: "server_error" } },
      { status: 508, headers: CORS_HEADERS }
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: { message: "Invalid JSON request body.", type: "invalid_request_error" } },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const requestedModel =
    typeof payload.model === "string" && payload.model.trim()
      ? payload.model.trim()
      : "buildora-web-1.5b-local";

  const auth = await verifyApiKeyRequest({
    headers: req.headers,
    requestedModel,
    recordUsage: true,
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
  const baseUrlV1 =
    savedTunnel?.baseUrl || (gpuUpstreamUrl ? `${gpuUpstreamUrl}/v1` : "");

  if (!baseUrlV1) {
    return NextResponse.json(
      {
        error: {
          message:
            "No GPU upstream URL configured for this cloud server. Save your Cloudflare Tunnel URL in Dashboard -> API & Plugin.",
          type: "server_error",
        },
      },
      { status: 503, headers: CORS_HEADERS }
    );
  }

  try {
    await ensureLocalCustomLlmReady({
      baseUrl: baseUrlV1,
      requestedModel,
      modelName: requestedModel,
      signal: req.signal,
    });
  } catch (err) {
    const message =
      err instanceof LocalLlmRuntimeError
        ? err.message
        : "GPU inference upstream is currently unavailable.";
    return NextResponse.json(
      { error: { message, type: "server_error" } },
      { status: 503, headers: CORS_HEADERS }
    );
  }

  const isStream = Boolean(payload.stream);

  let upstreamRes: Response;
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Buildora-Proxy-Hop": "1",
    };
    if (savedTunnel?.apiKey) {
      headers.Authorization = `Bearer ${savedTunnel.apiKey}`;
    }

    upstreamRes = await fetch(`${baseUrlV1}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...payload,
        ...(payload.messages !== undefined
          ? { messages: applyPositiveApiSystemPrompt(payload.messages) }
          : {}),
        model: requestedModel,
      }),
      signal: AbortSignal.any
        ? AbortSignal.any([req.signal, AbortSignal.timeout(120_000)])
        : AbortSignal.timeout(120_000),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          message: `Failed connecting to GPU backend (${err instanceof Error ? err.message : "offline"}).`,
          type: "server_error",
        },
      },
      { status: 502, headers: CORS_HEADERS }
    );
  }

  if (!upstreamRes.ok) {
    const text = await upstreamRes.text().catch(() => "");
    return NextResponse.json(
      {
        error: {
          message: text || `GPU backend returned HTTP ${upstreamRes.status}`,
          type: "server_error",
        },
      },
      { status: upstreamRes.status, headers: CORS_HEADERS }
    );
  }

  if (isStream && upstreamRes.body) {
    return new NextResponse(upstreamRes.body, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Buildora-Model": requestedModel,
      },
    });
  }

  const data = await upstreamRes.json();
  return NextResponse.json(data, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "X-Buildora-Model": requestedModel,
    },
  });
}
