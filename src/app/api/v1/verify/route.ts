import { NextResponse } from "next/server";
import { verifyApiKeyRequest } from "@/lib/security/api-keys";

export const dynamic = "force-dynamic";

async function handleVerify(req: Request) {
  const originalUri = req.headers.get("x-original-uri") || "";
  const originalMethod = (req.headers.get("x-original-method") || req.method).toUpperCase();
  const targetModel = req.headers.get("x-target-model") || undefined;

  // Do not increment inference quota for GET /v1/models discovery calls
  const isModelDiscovery =
    originalMethod === "GET" || /\/v1\/models(?:\?|$)/i.test(originalUri);

  const auth = await verifyApiKeyRequest({
    headers: req.headers,
    requestedModel: targetModel,
    recordUsage: !isModelDiscovery,
  });

  if (!auth.ok) {
    return NextResponse.json(
      { error: { message: auth.error, type: "authentication_error" } },
      { status: auth.status }
    );
  }

  const res = NextResponse.json(
    {
      valid: true,
      keyId: auth.credential.id,
      partner: auth.credential.partner_name || auth.credential.label,
      allowedModels: auth.credential.allowed_models,
      rateLimitRemaining: auth.remaining,
    },
    { status: 200 }
  );
  res.headers.set("X-Buildora-Key-Id", auth.credential.id);
  res.headers.set(
    "X-Buildora-Partner",
    (auth.credential.partner_name || auth.credential.label).replace(/[^\x20-\x7E]/g, "")
  );
  res.headers.set("X-RateLimit-Remaining", String(auth.remaining));
  return res;
}

export async function GET(req: Request) {
  return handleVerify(req);
}

export async function POST(req: Request) {
  return handleVerify(req);
}
