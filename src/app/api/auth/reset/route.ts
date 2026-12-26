import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { checkRateLimit, getClientIp, rateLimitHeaders } from "@/lib/security/rate-limit";

const resetSchema = z
  .object({
    oobCode: z.string().trim().min(6, "Valid Firebase reset oobCode is required").max(512),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
  })
  .strict();

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `auth_reset:${getClientIp(req)}`,
    limit: 10,
    windowMs: 300_000,
  });
  const rlHeaders = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonError(
      "Too many password reset attempts. Please try again later.",
      429,
      undefined,
      rlHeaders
    );
  }

  try {
    const body = resetSchema.parse(await req.json());
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
    if (!apiKey) {
      return jsonError("Authentication service is not configured.", 503, undefined, rlHeaders);
    }

    const fbRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oobCode: body.oobCode,
          newPassword: body.newPassword,
        }),
      }
    );

    const fbJson = (await fbRes.json().catch(() => ({}))) as { error?: { message?: string } };
    if (!fbRes.ok) {
      console.warn(
        "[buildora:auth] Password reset failed:",
        fbJson.error?.message ?? `HTTP_${fbRes.status}`
      );
      return jsonError("Invalid or expired password reset link.", 400, undefined, rlHeaders);
    }

    return jsonOk({ reset: true }, 200, rlHeaders);
  } catch (err) {
    return handleApiError(err);
  }
}
