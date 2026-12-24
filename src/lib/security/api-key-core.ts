import crypto from "node:crypto";
import { hashToken } from "../crypto.ts";
import { checkRateLimit } from "./rate-limit.ts";

export interface ApiCredentialRecord {
  id: string;
  user_id: string;
  label: string;
  partner_name: string | null;
  key_prefix: string;
  key_hash: string;
  allowed_models: string[];
  rate_limit_rpm: number;
  requests_used: number;
  active: boolean;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export type PublicApiCredential = Omit<ApiCredentialRecord, "key_hash">;

export function sanitizeApiCredential(record: ApiCredentialRecord): PublicApiCredential {
  const { key_hash: _omitHash, ...safe } = record;
  void _omitHash;
  return safe;
}

export function maskApiKey(rawKey: string): string {
  if (!rawKey || rawKey.length < 16) return "bld_live_••••";
  return `${rawKey.slice(0, 13)}••••${rawKey.slice(-4)}`;
}

export function generatePartnerApiKey(): {
  rawKey: string;
  keyHash: string;
  keyPrefix: string;
} {
  const token = crypto.randomBytes(24).toString("base64url");
  const rawKey = `bld_live_${token}`;
  return {
    rawKey,
    keyHash: hashToken(rawKey),
    keyPrefix: maskApiKey(rawKey),
  };
}

export function extractApiKeyFromHeaders(headers: Headers): string | null {
  const auth =
    headers.get("authorization") ||
    headers.get("x-original-authorization") ||
    "";
  const bearerMatch = auth.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch?.[1]) {
    return bearerMatch[1].trim();
  }
  const direct = headers.get("x-api-key")?.trim();
  if (direct) return direct;
  return null;
}

export function evaluateCredentialAccess(opts: {
  record: ApiCredentialRecord;
  requestedModel?: string | null;
  nowMs?: number;
  skipRateLimit?: boolean;
}): { ok: true; remaining: number } | { ok: false; status: number; error: string } {
  const { record } = opts;
  const nowMs = opts.nowMs ?? Date.now();

  if (!record.active) {
    return { ok: false, status: 403, error: "API credential is revoked or disabled." };
  }

  if (record.expires_at) {
    const expMs = Date.parse(record.expires_at);
    if (Number.isFinite(expMs) && expMs <= nowMs) {
      return { ok: false, status: 403, error: "API credential has expired." };
    }
  }

  const allowed = Array.isArray(record.allowed_models) ? record.allowed_models : [];
  if (
    opts.requestedModel &&
    allowed.length > 0 &&
    !allowed.includes("*") &&
    !allowed.includes(opts.requestedModel)
  ) {
    return {
      ok: false,
      status: 403,
      error: `Model "${opts.requestedModel}" is not enabled for this API credential.`,
    };
  }

  if (opts.skipRateLimit) {
    return { ok: true, remaining: record.rate_limit_rpm };
  }

  const rl = checkRateLimit({
    key: `gpu_api_key:${record.id}`,
    limit: Math.max(1, record.rate_limit_rpm || 30),
    windowMs: 60_000,
  });

  if (!rl.allowed) {
    return {
      ok: false,
      status: 429,
      error: `API credential rate limit exceeded (${record.rate_limit_rpm} req/min). Retry in ${rl.retryAfterSeconds}s.`,
    };
  }

  return { ok: true, remaining: rl.remaining };
}
