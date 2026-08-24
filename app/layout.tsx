import type { Metadata } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk } from "next/font/google";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";
import "./globals.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
});
const body = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-body",
});

export function generateMetadata(): Metadata {
  const portfolio = getPortfolioContent();
  const metadataBase = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
  if (!isCompletePortfolio(portfolio)) {
    return { title: "Portfolio", description: "Portfolio content has not been published yet.", metadataBase };
  }

  const title = `${portfolio.profile.name} — AI & Software Engineering Portfolio`;
  return {
    title: { default: title, template: `%s · ${portfolio.profile.name}` },
    description: portfolio.profile.intro,
    metadataBase,
    openGraph: { title, description: portfolio.profile.intro, type: "website" },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
