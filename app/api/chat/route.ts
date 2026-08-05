import { NextRequest, NextResponse } from "next/server";
import { PortfolioChatEngine } from "@/lib/chat/portfolio-chat";
import { ChatRequestSchema, createPortfolioModelAdapter } from "@/lib/chat/server";
import { getPortfolioContent } from "@/lib/portfolio/get-content";
import { isPublishablePortfolio } from "@/lib/portfolio/schema";
import { InMemoryRateLimiter, trustedClientKey } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

const limiter = new InMemoryRateLimiter({
  limit: 12,
  windowMs: 60_000,
  maxEntries: 5_000,
});

export async function POST(request: NextRequest) {
  const rate = limiter.check(trustedClientKey(request));
  if (rate.limited) return NextResponse.json(
    { error: "Too many requests" },
    { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
  );

  const parsed = ChatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid chat request" }, { status: 400 });

  const portfolio = await getPortfolioContent().readPublished();
  if (!isPublishablePortfolio(portfolio)) {
    return NextResponse.json({ error: "Portfolio is not published" }, { status: 503 });
  }
  const chat = new PortfolioChatEngine(createPortfolioModelAdapter());
  return NextResponse.json(await chat.respond(parsed.data, portfolio));
}
