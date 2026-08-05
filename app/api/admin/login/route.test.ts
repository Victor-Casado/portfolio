import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

const previousPassword = process.env.ADMIN_PASSWORD;

afterEach(() => {
  process.env.ADMIN_PASSWORD = previousPassword;
});

describe("admin login rate limit", () => {
  it("temporarily locks a client after repeated password failures", async () => {
    process.env.ADMIN_PASSWORD = "correct-password";
    const ip = `203.0.113.${Math.floor(Math.random() * 100) + 1}`;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await POST(loginRequest(ip));
      expect(response.status).toBe(303);
    }

    const locked = await POST(loginRequest(ip));
    expect(locked.status).toBe(429);
    expect(locked.headers.get("Retry-After")).toBeTruthy();
  });
});

function loginRequest(ip: string) {
  return new NextRequest("http://localhost/api/admin/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "x-real-ip": ip,
    },
    body: new URLSearchParams({ password: "wrong-password" }),
  });
}
