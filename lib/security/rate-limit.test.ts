import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter } from "./rate-limit";

describe("InMemoryRateLimiter", () => {
  it("locks a key after the configured number of attempts and resets", () => {
    const limiter = new InMemoryRateLimiter({ limit: 2, windowMs: 1_000 });

    expect(limiter.check("visitor", 0).limited).toBe(false);
    expect(limiter.check("visitor", 1).limited).toBe(false);
    expect(limiter.check("visitor", 2).limited).toBe(true);
    expect(limiter.check("visitor", 1_001).limited).toBe(false);
  });
});
