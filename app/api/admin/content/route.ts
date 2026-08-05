import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth/admin";
import { getPortfolioContent } from "@/lib/portfolio/get-content";
import { PortfolioDocumentSchema, PortfolioDraftSchema } from "@/lib/portfolio/schema";
import { hasValidRequestOrigin } from "@/lib/security/same-origin";

const RequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), content: PortfolioDraftSchema }),
  z.object({ action: z.literal("publish"), content: PortfolioDocumentSchema }),
  z.object({ action: z.literal("restore") }),
]);

export async function POST(request: Request) {
  if (!(await isAdmin().catch(() => false))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasValidRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid portfolio content", details: parsed.error.flatten() }, { status: 400 });

  const content = getPortfolioContent();
  if (parsed.data.action === "restore") {
    return NextResponse.json({ content: await content.restorePublishedToDraft(), message: "Published content restored to the draft." });
  }

  if (parsed.data.action === "publish") {
    return NextResponse.json({ content: await content.publishDraft(parsed.data.content), message: "Portfolio published." });
  }
  await content.saveDraft(parsed.data.content);
  return NextResponse.json({ content: parsed.data.content, message: "Draft saved." });
}
