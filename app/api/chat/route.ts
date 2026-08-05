import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { ModelAdapter } from "@/lib/chat/model";
import { OpenRouterModelAdapter } from "@/lib/chat/openrouter-model";
import { PortfolioChatEngine } from "@/lib/chat/portfolio-chat";
import { getPortfolioContent } from "@/lib/portfolio/get-content";
import { InMemoryRateLimiter, trustedClientKey } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

const RequestSchema = z.object({
  message: z.string().trim().min(1).max(2_000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2_000), presentedProjectIds: z.array(z.string()).max(4).optional() })).max(12).default([]),
});

const limiter = new InMemoryRateLimiter({
  limit: 12,
  windowMs: 60_000,
  maxEntries: 5_000,
});

function modelAdapter(): ModelAdapter {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return { complete: async () => { throw new Error("OPENROUTER_API_KEY is not configured"); } };
  return new OpenRouterModelAdapter({
    apiKey,
    model: process.env.OPENROUTER_MODEL ?? "openrouter/auto",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  });
}

export async function POST(request: NextRequest) {
  const rate = limiter.check(trustedClientKey(request));
  if (rate.limited) return NextResponse.json(
    { error: "Too many requests" },
    { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
  );

  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid chat request" }, { status: 400 });

  const portfolio = await getPortfolioContent().readPublished();
  const chat = new PortfolioChatEngine(modelAdapter());
  return NextResponse.json(await chat.respond(parsed.data, portfolio));
}
