import { describe, expect, it } from "vitest";
import { createAdminSession, verifyAdminSession } from "./session";

describe("admin session", () => {
  it("accepts a signed admin token and rejects a different secret", async () => {
    const secret = "a-secure-session-secret-with-32-characters";
    const token = await createAdminSession(secret);

    await expect(verifyAdminSession(token, secret)).resolves.toBe(true);
    await expect(
      verifyAdminSession(token, "a-different-session-secret-32-characters"),
    ).resolves.toBe(false);
  });

  it("rejects a malformed token", async () => {
    await expect(
      verifyAdminSession("not-a-token", "a-secure-session-secret-with-32-characters"),
    ).resolves.toBe(false);
  });
});
