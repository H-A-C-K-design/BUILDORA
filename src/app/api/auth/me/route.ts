import { getCurrentUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { isFirebaseAdminConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!isFirebaseAdminConfigured()) {
      return jsonError("Firebase Admin credentials are not configured.", 503, {
        code: "FIREBASE_NOT_CONFIGURED",
      });
    }
    const user = await getCurrentUser();
    if (!user) {
      return jsonError("Not authenticated", 401);
    }
    return jsonOk({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
