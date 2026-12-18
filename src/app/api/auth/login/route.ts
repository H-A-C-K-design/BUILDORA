import { z } from "zod";
import { createSessionCookieFromIdToken, setSessionCookie } from "@/lib/auth/session";
import { ensureUserDocuments } from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const loginSchema = z.object({
  idToken: z.string().optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  password: z.string().min(1).max(128).optional(),
});

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit({ key: `auth_login:${getClientIp(req)}`, limit: 15, windowMs: 60_000 });
    if (!rl.allowed) {
      return jsonError("Too many sign-in attempts. Please wait and try again.", 429);
    }
    const body = loginSchema.parse(await req.json());

    let idToken = body.idToken;
    if (!idToken && body.email && body.password) {
      const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
      if (!apiKey) {
        return jsonError(
          "NEXT_PUBLIC_FIREBASE_API_KEY is missing in .env.local.",
          503
        );
      }
      const fbRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: body.email,
            password: body.password,
            returnSecureToken: true,
          }),
        }
      );
      const fbJson = (await fbRes.json()) as {
        idToken?: string;
        error?: { message?: string };
      };
      if (!fbRes.ok || !fbJson.idToken) {
        return jsonError(fbJson.error?.message || "Invalid email or password.", 401);
      }
      idToken = fbJson.idToken;
    }

    if (!idToken) {
      return jsonError("Firebase idToken or email/password required.", 400);
    }

    const verified = await createSessionCookieFromIdToken(idToken);
    await ensureUserDocuments({
      uid: verified.uid,
      email: verified.email,
      fullName: verified.name,
      emailVerified: verified.emailVerified,
    });
    await setSessionCookie(verified.sessionCookie);

    return jsonOk({
      user: {
        id: verified.uid,
        email: verified.email,
        fullName: verified.name || verified.email.split("@")[0],
        role: "user",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
