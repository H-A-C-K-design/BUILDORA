import { z } from "zod";
import { getAdminAuth } from "@/lib/firebase/admin";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { checkRateLimit, getClientIp, rateLimitHeaders } from "@/lib/security/rate-limit";

const recoverSchema = z
  .object({
    email: z.string().trim().email("Valid email is required").toLowerCase(),
  })
  .strict();

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `auth_recover:${getClientIp(req)}`,
    limit: 10,
    windowMs: 300_000,
  });
  const rlHeaders = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonError(
      "Too many recovery attempts. Please try again later.",
      429,
      undefined,
      rlHeaders
    );
  }

  try {
    const body = recoverSchema.parse(await req.json());
    const adminAuth = getAdminAuth();
    try {
      await adminAuth.generatePasswordResetLink(body.email);
    } catch {
      // Do not leak user existence
    }

    return jsonOk(
      {
        message:
          "If an account exists for that email, Firebase Auth will handle password reset delivery.",
      },
      200,
      rlHeaders
    );
  } catch (err) {
    return handleApiError(err);
  }
}
