import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  getAdminPassword,
  getSessionSecret,
} from "@/lib/auth/admin";
import { createAdminSession } from "@/lib/auth/session";
import { InMemoryRateLimiter, trustedClientKey } from "@/lib/security/rate-limit";
import { hasValidRequestOrigin } from "@/lib/security/same-origin";

const limiter = new InMemoryRateLimiter({
  limit: 5,
  windowMs: 15 * 60_000,
  maxEntries: 5_000,
});

function matchesPassword(candidate: string, expected: string) {
  const left = createHash("sha256").update(candidate).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

function loginRedirect(request: NextRequest, error: string) {
  return NextResponse.redirect(new URL(`/admin/login?error=${error}`, request.url), 303);
}

export async function POST(request: NextRequest) {
  if (!hasValidRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const rate = limiter.check(trustedClientKey(request));
  if (rate.limited) {
    const response = loginRedirect(request, "limited");
    response.headers.set("Retry-After", String(rate.retryAfterSeconds));
    return response;
  }

  let expected: string;
  let secret: string;
  try {
    expected = getAdminPassword();
    secret = getSessionSecret();
  } catch {
    return loginRedirect(request, "config");
  }

  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  if (!matchesPassword(password, expected)) return loginRedirect(request, "invalid");

  const response = NextResponse.redirect(new URL("/admin", request.url), 303);
  response.cookies.set(ADMIN_COOKIE, await createAdminSession(secret), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}
