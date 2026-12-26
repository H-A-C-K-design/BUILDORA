import { z } from "zod";
import { getAdminAuth } from "@/lib/firebase/admin";
import { ensureUserDocuments } from "@/lib/db/firestore-store";
import {
  getFirebaseErrorCode,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/api/responses";
import { checkRateLimit, getClientIp, rateLimitHeaders } from "@/lib/security/rate-limit";

const registerSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8).max(128),
    fullName: z.string().trim().min(2).max(80),
    company: z.string().trim().max(80).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `auth_register:${getClientIp(req)}`,
    limit: 10,
    windowMs: 300_000,
  });
  const rlHeaders = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonError(
      "Too many registration attempts. Please try again later.",
      429,
      undefined,
      rlHeaders
    );
  }

  try {
    const body = registerSchema.parse(await req.json());
    const adminAuth = getAdminAuth();

    const userRecord = await adminAuth.createUser({
      email: body.email,
      password: body.password,
      displayName: body.fullName,
    });

    await ensureUserDocuments({
      uid: userRecord.uid,
      email: body.email,
      fullName: body.fullName,
      company: body.company ?? null,
      emailVerified: userRecord.emailVerified,
    });

    return jsonOk(
      {
        user: {
          id: userRecord.uid,
          email: body.email,
          fullName: body.fullName,
          role: "user",
        },
      },
      201,
      rlHeaders
    );
  } catch (err) {
    const code = getFirebaseErrorCode(err);
    if (
      code === "auth/email-already-exists" ||
      (err instanceof Error && err.message.includes("email-already-exists"))
    ) {
      return jsonError("An account with this email already exists.", 409, undefined, rlHeaders);
    }
    if (code === "auth/invalid-password" || code === "auth/weak-password") {
      return jsonError("Password does not meet security requirements.", 400, undefined, rlHeaders);
    }
    if (code === "auth/invalid-email") {
      return jsonError("Invalid email address.", 400, undefined, rlHeaders);
    }
    return handleApiError(err);
  }
}
