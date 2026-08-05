import { describe, expect, it } from "vitest";
import { hasValidRequestOrigin } from "./same-origin";

describe("hasValidRequestOrigin", () => {
  it("accepts same-origin and non-browser requests", () => {
    expect(
      hasValidRequestOrigin(
        new Request("https://portfolio.test/api/admin/content", {
          headers: { origin: "https://portfolio.test" },
        }),
      ),
    ).toBe(true);
    expect(
      hasValidRequestOrigin(
        new Request("https://portfolio.test/api/admin/content"),
      ),
    ).toBe(true);
  });

  it("rejects cross-origin browser requests", () => {
    expect(
      hasValidRequestOrigin(
        new Request("https://portfolio.test/api/admin/content", {
          headers: { origin: "https://attacker.test" },
        }),
      ),
    ).toBe(false);
  });
});
