import type { Metadata } from "next";
import localFont from "next/font/local";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";
import "./globals.css";

// Self-hosted variable fonts (latin subset), so builds never depend on Google Fonts.
const display = localFont({
  src: "./fonts/bricolage-grotesque.woff2",
  weight: "200 800",
  variable: "--font-display",
});
const body = localFont({
  src: "./fonts/hanken-grotesk.woff2",
  weight: "100 900",
  variable: "--font-body",
});

export function generateMetadata(): Metadata {
  const portfolio = getPortfolioContent();
  const metadataBase = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
  const { metadata } = portfolio.copy;
  if (!isCompletePortfolio(portfolio)) {
    return { title: metadata.title, description: metadata.description, metadataBase };
  }

  const title = metadata.title;
  return {
    title: { default: title, template: metadata.pageTitleTemplate },
    description: metadata.description,
    metadataBase,
    openGraph: { title, description: metadata.description, type: "website" },
    // app/opengraph-image.png fills og:image; X needs the large card type to show it full width.
    twitter: { card: "summary_large_image", title, description: metadata.description },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
