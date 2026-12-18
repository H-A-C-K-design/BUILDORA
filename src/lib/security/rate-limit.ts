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

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

/**
 * Fixed-window per-process rate limiter for authentication and AI execution routes.
 * For multi-region horizontal scaling, pair with Vercel WAF or distributed Redis limits.
 */
export function checkRateLimit(opts: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(opts.key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(opts.key, { count: 1, resetAt: now + opts.windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, opts.limit - 1),
      retryAfterSeconds: Math.ceil(opts.windowMs / 1000),
    };
  }

  if (existing.count >= opts.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, opts.limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}
