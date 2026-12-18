import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { nowIso } from "@/lib/db/firestore-store";
import { handleApiError, jsonOk } from "@/lib/api/responses";

export const dynamic = "force-dynamic";

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  company: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(500).optional(),
  preferredModel: z.string().trim().max(60).optional(),
  newPassword: z.string().min(8).optional(),
});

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
    const body = updateProfileSchema.parse(await req.json());
    const db = getAdminDb();

    if (body.newPassword) {
      await getAdminAuth().updateUser(user.id, { password: body.newPassword });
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
