import { clearSessionCookie, getCurrentUser } from "@/lib/auth/session";
import { getAdminAuth } from "@/lib/firebase/admin";
import { jsonOk } from "@/lib/api/responses";

export async function POST() {
  try {
    const user = await getCurrentUser().catch(() => null);
    if (user?.id) {
      await getAdminAuth().revokeRefreshTokens(user.id).catch(() => {});
    }
  } finally {
    await clearSessionCookie();
  }
  return jsonOk({ loggedOut: true });
}
