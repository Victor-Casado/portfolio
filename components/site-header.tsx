import Link from "next/link";
import type { Experience } from "@/lib/portfolio/schema";

export function SiteHeader({ name, copy, homeHref = "/" }: { name: string; copy: Experience["header"]; homeHref?: string }) {
  const monogram = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2);

  return (
    <header className="site-header">
      <Link className="brand" href={homeHref} aria-label={copy.homeLabel}>
        <span className="brand-mark" aria-hidden="true">{monogram}</span>
        <span className="brand-copy"><strong>{name}</strong><small>{copy.subtitle}</small></span>
      </Link>
      <span className="header-note">{copy.note}</span>
    </header>
  );
}
