import { NextRequest, NextResponse } from "next/server";
import { ChatInputSchema } from "@/lib/chat/input";
import { DEFAULT_OPENROUTER_MODEL, OpenRouterModelAdapter } from "@/lib/chat/openrouter-model";
import { PortfolioChatEngine } from "@/lib/chat/portfolio-chat";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";

export const runtime = "nodejs";

const portfolio = getPortfolioContent();
const copy = portfolio.copy.api;
const published = isCompletePortfolio(portfolio);

function noStoreJson(body: unknown, init: { status?: number; headers?: HeadersInit } = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store, max-age=0");
  return NextResponse.json(body, { ...init, headers });
}

export async function POST(request: NextRequest) {
  const parsed = ChatInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return noStoreJson({ error: copy.invalidRequest }, { status: 400 });

  if (!published) {
    return noStoreJson({ error: copy.incompleteContent }, { status: 503 });
  }
  const apiKey = process.env.OPENROUTER_API_KEY;
  // Temporary: only test questions carrying this header use the free router.
  const model = request.headers.has("X-Try-Free-Router")
    ? DEFAULT_OPENROUTER_MODEL
    : process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
  // Without a key, answers that need no model (the role-fit form) still work.
  const adapter = apiKey ? new OpenRouterModelAdapter({
    apiKey,
    model,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    appName: portfolio.copy.provider.appName,
  }) : null;
  const chat = new PortfolioChatEngine(adapter ?? { complete: () => Promise.reject(new Error("OPENROUTER_API_KEY is not set")) });
  const startedAt = performance.now();
  try {
    const result = await chat.respond(parsed.data, portfolio);
    const durationMs = performance.now() - startedAt;
    console.info("[chat.completed]", { model, durationMs: Math.round(durationMs) });
    return noStoreJson(result, {
      headers: {
        "Server-Timing": `openrouter;dur=${durationMs.toFixed(1)}`,
        // Temporary, while the free router is being checked.
        "X-Chat-Model": `asked ${model}, answered ${adapter?.answeredBy ?? "none"}`,
      },
    });
  } catch (error) {
    console.warn("[chat.provider_failure]", {
      model,
      durationMs: Math.round(performance.now() - startedAt),
      message: error instanceof Error ? error.message : "Unknown failure",
    });
    return noStoreJson({ error: copy.providerUnavailable }, { status: 503, headers: {
      "X-Chat-Model": `asked ${model}, answered ${adapter?.answeredBy ?? "none"}`,
      "X-Chat-Failure": error instanceof Error ? /\(\d+\)(: [A-Za-z ()]{1,60})?/.exec(error.message)?.[0] ?? error.name : "other",
    } });
  }
}
