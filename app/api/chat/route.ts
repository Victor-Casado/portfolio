import { NextRequest, NextResponse } from "next/server";
import { PortfolioChatEngine } from "@/lib/chat/portfolio-chat";
import { ChatRequestSchema, createPortfolioModelAdapter } from "@/lib/chat/server";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";
import { InMemoryRateLimiter, trustedClientKey } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

const limiter = new InMemoryRateLimiter({
  limit: 12,
  windowMs: 60_000,
  maxEntries: 5_000,
});

function noStoreJson(body: unknown, init: { status?: number; headers?: HeadersInit } = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store, max-age=0");
  return NextResponse.json(body, { ...init, headers });
}

export async function POST(request: NextRequest) {
  const portfolio = getPortfolioContent();
  const copy = portfolio.copy.api;
  const rate = limiter.check(trustedClientKey(request));
  if (rate.limited) return noStoreJson(
    { error: copy.rateLimited },
    { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
  );

  const parsed = ChatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return noStoreJson({ error: copy.invalidRequest }, { status: 400 });

  if (!isCompletePortfolio(portfolio)) {
    return noStoreJson({ error: copy.incompleteContent }, { status: 503 });
  }
  const chat = new PortfolioChatEngine(createPortfolioModelAdapter(portfolio.copy.provider.appName));
  try {
    return noStoreJson(await chat.respond(parsed.data, portfolio));
  } catch {
    return noStoreJson({ error: copy.providerUnavailable }, { status: 503 });
  }
}
