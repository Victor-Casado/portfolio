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

export async function POST(request: NextRequest) {
  const portfolio = getPortfolioContent();
  const copy = portfolio.experience.api;
  const rate = limiter.check(trustedClientKey(request));
  if (rate.limited) return NextResponse.json(
    { error: copy.rateLimited },
    { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
  );

  const parsed = ChatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: copy.invalidRequest }, { status: 400 });

  if (!isCompletePortfolio(portfolio)) {
    return NextResponse.json({ error: copy.incompleteContent }, { status: 503 });
  }
  const chat = new PortfolioChatEngine(createPortfolioModelAdapter(portfolio.experience.provider.appName));
  return NextResponse.json(await chat.respond(parsed.data, portfolio));
}
