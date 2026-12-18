import { z } from "zod";
import { handleApiError, jsonOk } from "@/lib/api/responses";
import { createSessionCookieFromIdToken, setSessionCookie } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  ensureUserDocuments,
  integrationDocId,
  nowIso,
} from "@/lib/db/firestore-store";
import { encryptSecret } from "@/lib/crypto";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const sessionSchema = z.object({
  idToken: z.string().min(20, "Valid Firebase ID token is required"),
  fullName: z.string().trim().max(80).optional(),
  company: z.string().trim().max(80).optional(),
  githubAccessToken: z.string().trim().min(8).optional(),
});

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit({
      key: `auth_session:${getClientIp(req)}`,
      limit: 20,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return new Response(
        JSON.stringify({ error: "Too many authentication requests. Please wait and try again." }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }
    const body = sessionSchema.parse(await req.json());
    const verified = await createSessionCookieFromIdToken(body.idToken);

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

    return jsonOk({
      authenticated: true,
      user: {
        id: verified.uid,
        email: verified.email,
        fullName: body.fullName || verified.name || verified.email.split("@")[0],
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
