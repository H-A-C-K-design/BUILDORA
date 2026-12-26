import { z } from "zod";
import {
  getFirebaseErrorCode,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/api/responses";
import { createSessionCookieFromIdToken, setSessionCookie } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  ensureUserDocuments,
  integrationDocId,
  nowIso,
} from "@/lib/db/firestore-store";
import { encryptSecret } from "@/lib/crypto";
import { checkRateLimit, getClientIp, rateLimitHeaders } from "@/lib/security/rate-limit";
import { verifyRecaptchaToken } from "@/lib/security/recaptcha";

const sessionSchema = z
  .object({
    idToken: z.string().trim().min(20, "Valid Firebase ID token is required").max(8192),
    fullName: z.string().trim().max(80).optional(),
    company: z.string().trim().max(80).optional(),
    githubAccessToken: z.string().trim().min(8).max(512).optional(),
    recaptchaToken: z.string().trim().max(4096).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `auth_session:${getClientIp(req)}`,
    limit: 20,
    windowMs: 60_000,
  });
  const rlHeaders = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonError(
      "Too many authentication requests. Please wait and try again.",
      429,
      undefined,
      rlHeaders
    );
  }

  try {
    const body = sessionSchema.parse(await req.json());
    const rc = await verifyRecaptchaToken(body.recaptchaToken, getClientIp(req));
    if (!rc.ok) {
      return jsonError(
        rc.reason || "reCAPTCHA verification failed.",
        400,
        undefined,
        rlHeaders
      );
    }
    let verified: Awaited<ReturnType<typeof createSessionCookieFromIdToken>>;
    try {
      verified = await createSessionCookieFromIdToken(body.idToken);
    } catch (verifyErr) {
      console.warn(
        "[buildora:auth] Session token verification failed:",
        getFirebaseErrorCode(verifyErr) ?? "invalid_token"
      );
      return jsonError(
        "Invalid or expired authentication token.",
        401,
        undefined,
        rlHeaders
      );
    }

    await ensureUserDocuments({
      uid: verified.uid,
      email: verified.email,
      fullName: body.fullName || verified.name,
      company: body.company ?? null,
      emailVerified: verified.emailVerified,
    });

    if (body.githubAccessToken) {
      const ghRes = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${body.githubAccessToken}`,
          "User-Agent": "Buildora-AI-Studio",
        },
      }).catch(() => null);
      if (ghRes?.ok) {
        const ghUser = (await ghRes.json()) as { login?: string };
        const db = getAdminDb();
        const ts = nowIso();
        await db
          .collection("integrations")
          .doc(integrationDocId(verified.uid, "github"))
          .set({
            user_id: verified.uid,
            provider: "github",
            status: "connected",
            account_label: ghUser.login
              ? `@${ghUser.login}`
              : body.fullName || verified.email || "GitHub OAuth",
            encrypted_credentials: encryptSecret(body.githubAccessToken),
            metadata: { source: "firebase_oauth" },
            last_verified_at: ts,
            created_at: ts,
            updated_at: ts,
          });
      }
    }

    await setSessionCookie(verified.sessionCookie);

    return jsonOk(
      {
        authenticated: true,
        user: {
          id: verified.uid,
          email: verified.email,
          fullName: body.fullName || verified.name || verified.email.split("@")[0],
        },
      },
      200,
      rlHeaders
    );
  } catch (err) {
    return handleApiError(err);
  }
}
