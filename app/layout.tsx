import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Victor Casado · AI Systems Engineer",
    template: "%s · Victor Casado",
  },
  description:
    "AI-assisted systems, production products, and engineering case studies by Victor Casado.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  openGraph: {
    title: "Victor Casado · AI Systems Engineer",
    description:
      "Reliable AI-assisted systems grounded in deterministic logic, evidence, and evaluation.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
