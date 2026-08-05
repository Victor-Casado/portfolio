import { describe, expect, it } from "vitest";
import { createAdminSession, verifyAdminSession } from "./session";

describe("AdminAuth", () => {
  it("accepts a valid signed admin session and rejects a forged token", async () => {
    const secret = "a-secret-that-is-long-enough-for-session-signing";
    const token = await createAdminSession(secret);

    await expect(verifyAdminSession(token, secret)).resolves.toBe(true);
    await expect(verifyAdminSession(`${token}forged`, secret)).resolves.toBe(false);
  });
});
