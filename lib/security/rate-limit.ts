export class InMemoryRateLimiter {
  private readonly buckets = new Map<
    string,
    { count: number; resetAt: number }
  >();

  constructor(
    private readonly options: {
      limit: number;
      windowMs: number;
      maxEntries?: number;
    },
  ) {}

  check(key: string, now = Date.now()) {
    for (const [bucketKey, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(bucketKey);
    }

    const existing = this.buckets.get(key);
    if (!existing) {
      if (this.buckets.size >= (this.options.maxEntries ?? 5_000)) {
        const oldest = this.buckets.keys().next().value;
        if (oldest) this.buckets.delete(oldest);
      }
      this.buckets.set(key, {
        count: 1,
        resetAt: now + this.options.windowMs,
      });
      return { limited: false, retryAfterSeconds: 0 };
    }

    existing.count += 1;
    return {
      limited: existing.count > this.options.limit,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1_000)),
    };
  }
}

export function trustedClientKey(
  request: Request,
  trustedHeader = process.env.TRUSTED_CLIENT_IP_HEADER ||
    (process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : ""),
) {
  if (!trustedHeader) return "shared-untrusted-edge";
  const forwarded = request.headers
    .get(trustedHeader)
    ?.split(",")[0]
    ?.trim();
  return forwarded || "shared-untrusted-edge";
}
