import { getAdminDb } from "@/lib/firebase/admin";
import { integrationDocId } from "@/lib/db/firestore-store";
import { decryptSecret } from "@/lib/crypto";

export interface SavedGpuTunnelConfig {
  baseUrl: string;
  apiKey?: string;
  label?: string;
}

function normalizeV1Url(raw: string): string {
  const clean = raw.trim().replace(/\/+$/, "");
  return clean.endsWith("/v1") ? clean : `${clean}/v1`;
}

export async function resolveUserGpuTunnel(
  userId?: string | null
): Promise<SavedGpuTunnelConfig | null> {
  if (!userId) return null;
  try {
    const db = getAdminDb();
    const doc = await db
      .collection("integrations")
      .doc(integrationDocId(userId, "gpu_tunnel"))
      .get();
    if (!doc.exists) return null;
    const data = doc.data() as {
      status?: string;
      encrypted_credentials?: string | null;
      account_label?: string | null;
    };
    if (data.status !== "connected" || !data.encrypted_credentials) {
      return null;
    }
    const parsed = JSON.parse(decryptSecret(data.encrypted_credentials)) as {
      url?: string;
      apiKey?: string;
    };
    if (!parsed.url || !parsed.url.trim()) return null;
    return {
      baseUrl: normalizeV1Url(parsed.url),
      apiKey: parsed.apiKey?.trim() || undefined,
      label: data.account_label ?? undefined,
    };
  } catch {
    return null;
  }
}
