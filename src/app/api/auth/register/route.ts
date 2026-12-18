import { z } from "zod";
import { getAdminAuth } from "@/lib/firebase/admin";
import { ensureUserDocuments } from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(80),
  company: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit({
      key: `auth_register:${getClientIp(req)}`,
      limit: 10,
      windowMs: 300_000,
    });
    if (!rl.allowed) {
      return jsonError("Too many registration attempts. Please try again later.", 429);
    }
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
      201
    );
  } catch (err) {
    if (err instanceof Error && err.message.includes("email-already-exists")) {
      return jsonError("An account with this email already exists.", 409);
    }
    return handleApiError(err);
  }
}
