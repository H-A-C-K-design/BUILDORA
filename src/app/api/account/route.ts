import { z } from "zod";
import {
  createSessionCookieFromIdToken,
  requireAuthenticatedUser,
  setSessionCookie,
} from "@/lib/auth/session";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { nowIso } from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { checkRateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
    company: z.string().trim().max(80).optional(),
    bio: z.string().trim().max(500).optional(),
    preferredModel: z.string().trim().max(60).optional(),
    currentPassword: z.string().min(1).max(128).optional(),
    newPassword: z.string().min(8).max(128).optional(),
  })
  .strict();

async function verifyFirebaseEmailPassword(email: string, password: string): Promise<string | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) return null;
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  if (!res.ok) return null;
  const json = (await res.json()) as { idToken?: string };
  return json.idToken ?? null;
}

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const db = getAdminDb();

    const usageSnap = await db
      .collection("usage_records")
      .where("user_id", "==", user.id)
      .get();

    const usageHistory = usageSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as {
          action_type: string;
          model: string;
          total_tokens: number;
          credits_delta: number;
          created_at: string;
        }),
      }))
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .slice(0, 30);

    return jsonOk({ user, usageHistory });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const rl = checkRateLimit({ key: `account_patch:${user.id}`, limit: 15, windowMs: 300_000 });
    const rlHeaders = rateLimitHeaders(rl);
    if (!rl.allowed) {
      return jsonError("Too many account updates. Please try again later.", 429, undefined, rlHeaders);
    }

    const body = updateProfileSchema.parse(await req.json());
    const db = getAdminDb();

    if (body.newPassword) {
      if (!body.currentPassword) {
        return jsonError("Current password is required to set a new password.", 400);
      }
      const verifiedOld = await verifyFirebaseEmailPassword(user.email, body.currentPassword);
      if (!verifiedOld) {
        return jsonError("Current password is incorrect.", 403);
      }

      const adminAuth = getAdminAuth();
      await adminAuth.updateUser(user.id, { password: body.newPassword });
      await adminAuth.revokeRefreshTokens(user.id);
      const freshIdToken = await verifyFirebaseEmailPassword(user.email, body.newPassword);
      if (freshIdToken) {
        const refreshed = await createSessionCookieFromIdToken(freshIdToken);
        await setSessionCookie(refreshed.sessionCookie);
      }
    }

    const updates: Record<string, unknown> = { updated_at: nowIso() };
    if (body.fullName !== undefined) updates.full_name = body.fullName;
    if (body.company !== undefined) updates.company = body.company;
    if (body.bio !== undefined) updates.bio = body.bio;
    if (body.preferredModel !== undefined) updates.preferred_model = body.preferredModel;

    await db.collection("profiles").doc(user.id).set(updates, { merge: true });
    if (body.fullName) {
      await getAdminAuth().updateUser(user.id, { displayName: body.fullName }).catch(() => {});
    }

    return jsonOk({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
