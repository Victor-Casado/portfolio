import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth/admin";
import { PortfolioChatEngine } from "@/lib/chat/portfolio-chat";
import { ChatRequestSchema, createPortfolioModelAdapter } from "@/lib/chat/server";
import { getPortfolioContent } from "@/lib/portfolio/get-content";
import { isPublishablePortfolio } from "@/lib/portfolio/schema";
import { hasValidRequestOrigin } from "@/lib/security/same-origin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await isAdmin().catch(() => false))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasValidRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const parsed = ChatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid chat request" }, { status: 400 });
  }

  const portfolio = await getPortfolioContent().readDraft();
  if (!isPublishablePortfolio(portfolio)) {
    return NextResponse.json({ error: "Draft is incomplete" }, { status: 409 });
  }
  const chat = new PortfolioChatEngine(createPortfolioModelAdapter());
  return NextResponse.json(await chat.respond(parsed.data, portfolio, "draft"));
}
