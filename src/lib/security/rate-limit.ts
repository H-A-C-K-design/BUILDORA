interface BucketState {
  count: number;
  resetAt: number;
}

declare global {
  var __buildoraRateBuckets: Map<string, BucketState> | undefined;
}

const buckets = global.__buildoraRateBuckets ?? new Map<string, BucketState>();
if (!global.__buildoraRateBuckets) {
  global.__buildoraRateBuckets = buckets;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAtUnix: number;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export function rateLimitHeaders(
  rl: RateLimitResult,
  includeRetryAfter = !rl.allowed
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(rl.limit),
    "X-RateLimit-Remaining": String(rl.remaining),
    "X-RateLimit-Reset": String(rl.resetAtUnix),
  };
  if (includeRetryAfter) {
    headers["Retry-After"] = String(rl.retryAfterSeconds);
  }
  return headers;
}

/**
 * Fixed-window per-process rate limiter for authentication and AI execution routes.
 * For multi-region horizontal scaling, pair with Cloudflare WAF or distributed Redis limits.
 */
export function checkRateLimit(opts: {
  key: string;
  limit: number;
  windowMs: number;
}): RateLimitResult {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(opts.key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + opts.windowMs;
    buckets.set(opts.key, { count: 1, resetAt });
    return {
      allowed: true,
      limit: opts.limit,
      remaining: Math.max(0, opts.limit - 1),
      retryAfterSeconds: Math.ceil(opts.windowMs / 1000),
      resetAtUnix: Math.ceil(resetAt / 1000),
    };
  }

  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  const resetAtUnix = Math.ceil(existing.resetAt / 1000);

  if (existing.count >= opts.limit) {
    return {
      allowed: false,
      limit: opts.limit,
      remaining: 0,
      retryAfterSeconds,
      resetAtUnix,
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    limit: opts.limit,
    remaining: Math.max(0, opts.limit - existing.count),
    retryAfterSeconds,
    resetAtUnix,
  };
}

const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const FAILED_LOGIN_MAX = 10;

export function checkAccountLockout(email: string): RateLimitResult {
  const key = `auth_fail:${email.trim().toLowerCase()}`;
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    return {
      allowed: true,
      limit: FAILED_LOGIN_MAX,
      remaining: FAILED_LOGIN_MAX,
      retryAfterSeconds: 0,
      resetAtUnix: Math.ceil((now + FAILED_LOGIN_WINDOW_MS) / 1000),
    };
  }
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  const resetAtUnix = Math.ceil(existing.resetAt / 1000);
  if (existing.count >= FAILED_LOGIN_MAX) {
    return {
      allowed: false,
      limit: FAILED_LOGIN_MAX,
      remaining: 0,
      retryAfterSeconds,
      resetAtUnix,
    };
  }
  return {
    allowed: true,
    limit: FAILED_LOGIN_MAX,
    remaining: Math.max(0, FAILED_LOGIN_MAX - existing.count),
    retryAfterSeconds,
    resetAtUnix,
  };
}

export function recordFailedLoginAttempt(email: string): void {
  checkRateLimit({
    key: `auth_fail:${email.trim().toLowerCase()}`,
    limit: FAILED_LOGIN_MAX,
    windowMs: FAILED_LOGIN_WINDOW_MS,
  });
}

export function clearFailedLoginAttempts(email: string): void {
  buckets.delete(`auth_fail:${email.trim().toLowerCase()}`);
}
