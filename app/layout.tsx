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

const metadataBase = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");

export function generateMetadata(): Metadata {
  const portfolio = getPortfolioContent();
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

function personJsonLd(): string | null {
  const portfolio = getPortfolioContent();
  if (!isCompletePortfolio(portfolio)) return null;

  const { profile } = portfolio;
  const { person } = portfolio.copy.metadata;
  const school = (name: string) => ({ "@type": "EducationalOrganization", name });
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    url: metadataBase.href,
    image: new URL(profile.photoUrl, metadataBase).href,
    jobTitle: person.jobTitle,
    affiliation: school(person.affiliation),
    alumniOf: person.alumniOf.map(school),
    sameAs: [profile.linkedinUrl, profile.githubUrl, ...person.sameAs].filter(Boolean),
  };
  // Escape "<" so a value can never close the script tag early.
  return JSON.stringify(jsonLd).replace(/</g, "\\u003c");
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const jsonLd = personJsonLd();
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} data-scroll-behavior="smooth">
      <head>
        {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      </head>
      <body>{children}</body>
    </html>
  );
}
