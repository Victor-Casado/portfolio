import { NextRequest, NextResponse } from "next/server";
import { ChatInputSchema } from "@/lib/chat/input";
import { DEFAULT_OPENROUTER_MODEL, OpenRouterModelAdapter } from "@/lib/chat/openrouter-model";
import { PortfolioChatEngine } from "@/lib/chat/portfolio-chat";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";

export const runtime = "nodejs";

function noStoreJson(body: unknown, init: { status?: number; headers?: HeadersInit } = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store, max-age=0");
  return NextResponse.json(body, { ...init, headers });
}

export async function POST(request: NextRequest) {
  const portfolio = getPortfolioContent();
  const copy = portfolio.copy.api;
  const parsed = ChatInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return noStoreJson({ error: copy.invalidRequest }, { status: 400 });

  if (!isCompletePortfolio(portfolio)) {
    return noStoreJson({ error: copy.incompleteContent }, { status: 503 });
  }
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return noStoreJson({ error: copy.providerUnavailable }, { status: 503 });
  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
  const chat = new PortfolioChatEngine(new OpenRouterModelAdapter({
    apiKey,
    model,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    appName: portfolio.copy.provider.appName,
  }));
  const startedAt = performance.now();
  try {
    const result = await chat.respond(parsed.data, portfolio);
    const durationMs = performance.now() - startedAt;
    console.info("[chat.completed]", { model, durationMs: Math.round(durationMs) });
    return noStoreJson({ ...result, debugRaw: (globalThis as { __lastRaw?: unknown }).__lastRaw }, {
      headers: { "Server-Timing": `openrouter;dur=${durationMs.toFixed(1)}` },
    });
  } catch (error) {
    console.warn("[chat.provider_failure]", {
      model,
      durationMs: Math.round(performance.now() - startedAt),
      message: error instanceof Error ? error.message : "Unknown failure",
    });
    return noStoreJson({ error: copy.providerUnavailable, debugRaw: (globalThis as { __lastRaw?: unknown }).__lastRaw }, { status: 503 });
  }
}
