import { z } from "zod";
import { createSessionCookieFromIdToken, setSessionCookie } from "@/lib/auth/session";
import { ensureUserDocuments } from "@/lib/db/firestore-store";
import {
  getFirebaseErrorCode,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/api/responses";
import {
  checkAccountLockout,
  checkRateLimit,
  clearFailedLoginAttempts,
  getClientIp,
  rateLimitHeaders,
  recordFailedLoginAttempt,
} from "@/lib/security/rate-limit";
import { verifyRecaptchaToken } from "@/lib/security/recaptcha";

const loginSchema = z
  .object({
    idToken: z.string().trim().min(1, "Valid Firebase ID token is required").max(8192).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    password: z.string().min(1).max(128).optional(),
    recaptchaToken: z.string().trim().max(4096).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `auth_login:${getClientIp(req)}`,
    limit: 10,
    windowMs: 60_000,
  });
  const rlHeaders = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonError(
      "Too many sign-in attempts. Please wait and try again.",
      429,
      undefined,
      rlHeaders
    );
  }

  try {
    const body = loginSchema.parse(await req.json());
    const rc = await verifyRecaptchaToken(body.recaptchaToken, getClientIp(req));
    if (!rc.ok) {
      return jsonError(
        rc.reason || "reCAPTCHA verification failed.",
        400,
        undefined,
        rlHeaders
      );
    }

    let idToken = body.idToken;
    if (!idToken && body.email && body.password) {
      const lockout = checkAccountLockout(body.email);
      if (!lockout.allowed) {
        return jsonError(
          "Too many failed sign-in attempts for this account. Please try again later.",
          429,
          undefined,
          rateLimitHeaders(lockout, true)
        );
      }

      const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
      if (!apiKey) {
        return jsonError("Authentication service is not configured.", 503, undefined, rlHeaders);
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
      const fbJson = (await fbRes.json().catch(() => ({}))) as {
        idToken?: string;
        error?: { message?: string };
      };
      if (!fbRes.ok || !fbJson.idToken) {
        recordFailedLoginAttempt(body.email);
        console.warn(
          "[buildora:auth] Password sign-in failed:",
          fbJson.error?.message ?? `HTTP_${fbRes.status}`
        );
        return jsonError("Invalid email or password.", 401, undefined, rlHeaders);
      }
      clearFailedLoginAttempts(body.email);
      idToken = fbJson.idToken;
    }

    if (!idToken) {
      return jsonError(
        "Firebase idToken or email/password required.",
        400,
        undefined,
        rlHeaders
      );
    }

    let verified: Awaited<ReturnType<typeof createSessionCookieFromIdToken>>;
    try {
      verified = await createSessionCookieFromIdToken(idToken);
    } catch (verifyErr) {
      console.warn(
        "[buildora:auth] ID token verification failed:",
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
      fullName: verified.name,
      emailVerified: verified.emailVerified,
    });
    await setSessionCookie(verified.sessionCookie);

    return jsonOk(
      {
        user: {
          id: verified.uid,
          email: verified.email,
          fullName: verified.name || verified.email.split("@")[0],
          role: "user",
        },
      },
      200,
      rlHeaders
    );
  } catch (err) {
    return handleApiError(err);
  }
}
