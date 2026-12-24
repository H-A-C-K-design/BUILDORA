import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { hashToken } from "@/lib/crypto";
import {
  evaluateCredentialAccess,
  extractApiKeyFromHeaders,
  generatePartnerApiKey,
  maskApiKey,
  sanitizeApiCredential,
  type ApiCredentialRecord,
  type PublicApiCredential,
} from "@/lib/security/api-key-core";

export {
  evaluateCredentialAccess,
  extractApiKeyFromHeaders,
  generatePartnerApiKey,
  maskApiKey,
  sanitizeApiCredential,
  type ApiCredentialRecord,
  type PublicApiCredential,
};

interface CachedKeyEntry {
  record: ApiCredentialRecord;
  cachedAt: number;
}

declare global {
  var __buildoraApiKeyCache: Map<string, CachedKeyEntry> | undefined;
}

const CACHE_TTL_MS = 3_000;
const keyCache = globalThis.__buildoraApiKeyCache ?? new Map<string, CachedKeyEntry>();
if (!globalThis.__buildoraApiKeyCache) {
  globalThis.__buildoraApiKeyCache = keyCache;
}

export function invalidateApiKeyCache(keyHash?: string): void {
  if (keyHash) {
    keyCache.delete(keyHash);
    return;
  }
  keyCache.clear();
}

export async function listPartnerApiKeys(userId: string): Promise<PublicApiCredential[]> {
  const db = getAdminDb();
  const snap = await db.collection("gpu_api_keys").where("user_id", "==", userId).get();
  return snap.docs
    .map((d) =>
      sanitizeApiCredential({
        id: d.id,
        ...(d.data() as Omit<ApiCredentialRecord, "id">),
      })
    )
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
}

export async function createPartnerApiKey(opts: {
  userId: string;
  label: string;
  partnerName?: string | null;
  allowedModels?: string[];
  rateLimitRpm?: number;
  expiresInDays?: number | null;
}): Promise<{ credential: PublicApiCredential; rawKey: string }> {
  const db = getAdminDb();
  const existing = await db.collection("gpu_api_keys").where("user_id", "==", opts.userId).get();
  if (existing.size >= 25) {
    throw new Error("Maximum of 25 API credentials per account reached. Delete an unused key first.");
  }

  const { rawKey, keyHash, keyPrefix } = generatePartnerApiKey();
  const now = new Date();
  const ts = now.toISOString();
  const expiresAt =
    opts.expiresInDays && opts.expiresInDays > 0
      ? new Date(now.getTime() + opts.expiresInDays * 86_400_000).toISOString()
      : null;

  const allowedModels =
    opts.allowedModels && opts.allowedModels.length > 0
      ? Array.from(new Set(opts.allowedModels.map((m) => m.trim()).filter(Boolean)))
      : ["buildora-web-1.5b-local", "qwen2.5-coder-7b-local"];

  const recordData: Omit<ApiCredentialRecord, "id"> = {
    user_id: opts.userId,
    label: opts.label.trim(),
    partner_name: opts.partnerName?.trim() || null,
    key_prefix: keyPrefix,
    key_hash: keyHash,
    allowed_models: allowedModels,
    rate_limit_rpm: Math.min(300, Math.max(1, opts.rateLimitRpm ?? 30)),
    requests_used: 0,
    active: true,
    expires_at: expiresAt,
    last_used_at: null,
    created_at: ts,
    updated_at: ts,
  };

  const ref = await db.collection("gpu_api_keys").add(recordData);
  const fullRecord: ApiCredentialRecord = { id: ref.id, ...recordData };
  keyCache.set(keyHash, { record: fullRecord, cachedAt: Date.now() });

  return {
    credential: sanitizeApiCredential(fullRecord),
    rawKey,
  };
}

export async function updatePartnerApiKey(opts: {
  id: string;
  userId: string;
  active?: boolean;
  label?: string;
  rateLimitRpm?: number;
  allowedModels?: string[];
}): Promise<PublicApiCredential | null> {
  const db = getAdminDb();
  const ref = db.collection("gpu_api_keys").doc(opts.id);
  const snap = await ref.get();
  if (!snap.exists) return null;

  const data = snap.data() as Omit<ApiCredentialRecord, "id">;
  if (data.user_id !== opts.userId) return null;

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (typeof opts.active === "boolean") updates.active = opts.active;
  if (typeof opts.label === "string" && opts.label.trim()) updates.label = opts.label.trim();
  if (typeof opts.rateLimitRpm === "number") {
    updates.rate_limit_rpm = Math.min(300, Math.max(1, opts.rateLimitRpm));
  }
  if (Array.isArray(opts.allowedModels) && opts.allowedModels.length > 0) {
    updates.allowed_models = Array.from(
      new Set(opts.allowedModels.map((m) => m.trim()).filter(Boolean))
    );
  }

  await ref.update(updates);
  invalidateApiKeyCache(data.key_hash);

  const updatedSnap = await ref.get();
  return sanitizeApiCredential({
    id: updatedSnap.id,
    ...(updatedSnap.data() as Omit<ApiCredentialRecord, "id">),
  });
}

export async function deletePartnerApiKey(id: string, userId: string): Promise<boolean> {
  const db = getAdminDb();
  const ref = db.collection("gpu_api_keys").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return false;
  const data = snap.data() as Omit<ApiCredentialRecord, "id">;
  if (data.user_id !== userId) return false;
  await ref.delete();
  invalidateApiKeyCache(data.key_hash);
  return true;
}

export async function verifyApiKeyRequest(opts: {
  headers: Headers;
  requestedModel?: string | null;
  recordUsage?: boolean;
}): Promise<
  | {
      ok: true;
      credential: PublicApiCredential;
      remaining: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    }
> {
  const rawKey = extractApiKeyFromHeaders(opts.headers);
  if (!rawKey) {
    return {
      ok: false,
      status: 401,
      error:
        "Missing API credentials. Pass Authorization: Bearer bld_live_... or X-API-Key header.",
    };
  }

  const keyHash = hashToken(rawKey);
  const cached = keyCache.get(keyHash);
  let record: ApiCredentialRecord | null = null;

  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    record = cached.record;
  } else {
    const db = getAdminDb();
    const snap = await db
      .collection("gpu_api_keys")
      .where("key_hash", "==", keyHash)
      .limit(1)
      .get();

    if (!snap.empty) {
      const doc = snap.docs[0];
      record = {
        id: doc.id,
        ...(doc.data() as Omit<ApiCredentialRecord, "id">),
      };
      keyCache.set(keyHash, { record, cachedAt: Date.now() });
    }
  }

  if (!record) {
    return { ok: false, status: 401, error: "Invalid API credential." };
  }

  const access = evaluateCredentialAccess({
    record,
    requestedModel: opts.requestedModel,
  });

  if (!access.ok) {
    return access;
  }

  if (opts.recordUsage !== false) {
    const nowIsoStr = new Date().toISOString();
    record.requests_used += 1;
    record.last_used_at = nowIsoStr;
    const db = getAdminDb();
    void db
      .collection("gpu_api_keys")
      .doc(record.id)
      .update({
        requests_used: FieldValue.increment(1),
        last_used_at: nowIsoStr,
        updated_at: nowIsoStr,
      })
      .catch(() => {});
  }

  return {
    ok: true,
    credential: sanitizeApiCredential(record),
    remaining: access.remaining,
  };
}
