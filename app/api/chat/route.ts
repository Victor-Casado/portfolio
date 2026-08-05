import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { ModelAdapter } from "@/lib/chat/model";
import { OpenRouterModelAdapter } from "@/lib/chat/openrouter-model";
import { PortfolioChatEngine } from "@/lib/chat/portfolio-chat";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const runtime = "nodejs";

const RequestSchema = z.object({
  message: z.string().trim().min(1).max(2_000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2_000) })).max(12).default([]),
});

const buckets = new Map<string, { count: number; resetAt: number }>();

function rateLimited(key: string) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > 12;
}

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
  const key = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(key)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid chat request" }, { status: 400 });

  const portfolio = await getPortfolioContent().readPublished();
  const chat = new PortfolioChatEngine(modelAdapter());
  return NextResponse.json(await chat.respond(parsed.data, portfolio));
}
