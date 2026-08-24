import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter, trustedClientKey } from "./rate-limit";

describe("InMemoryRateLimiter", () => {
  it("locks a key after the configured number of attempts and resets", () => {
    const limiter = new InMemoryRateLimiter({ limit: 2, windowMs: 1_000 });

    expect(limiter.check("visitor", 0).limited).toBe(false);
    expect(limiter.check("visitor", 1).limited).toBe(false);
    expect(limiter.check("visitor", 2).limited).toBe(true);
    expect(limiter.check("visitor", 1_001).limited).toBe(false);
  });

  it("ignores spoofable IP headers unless the deployment marks one as trusted", () => {
    const request = new Request("https://portfolio.test/api/chat", {
      headers: {
        "x-real-ip": "198.51.100.20",
        "x-forwarded-for": "203.0.113.8, 10.0.0.1",
      },
    });

    expect(trustedClientKey(request, "")).toBe("shared-untrusted-edge");
    expect(trustedClientKey(request, "x-real-ip")).toBe("198.51.100.20");
    expect(trustedClientKey(request, "x-forwarded-for")).toBe("203.0.113.8");
  });
});
