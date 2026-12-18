import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const resetSchema = z.object({
  oobCode: z.string().trim().min(6, "Valid Firebase reset oobCode is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
});

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit({
      key: `auth_reset:${getClientIp(req)}`,
      limit: 10,
      windowMs: 300_000,
    });
    if (!rl.allowed) {
      return jsonError("Too many password reset attempts. Please try again later.", 429);
    }
    const body = resetSchema.parse(await req.json());
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
    if (!apiKey) {
      return jsonError("NEXT_PUBLIC_FIREBASE_API_KEY is missing in .env.local.", 503);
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

    const fbJson = (await fbRes.json()) as { error?: { message?: string } };
    if (!fbRes.ok) {
      return jsonError(fbJson.error?.message || "Password reset failed.", 400);
    }

    return jsonOk({ reset: true });
  } catch (err) {
    return handleApiError(err);
  }
}
