import Link from "next/link";

export function SiteHeader({ name, homeHref = "/" }: { name: string; homeHref?: string }) {
  const monogram = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2);

  return (
    <header className="site-header">
      <Link className="brand" href={homeHref} aria-label={`${name}, home`}>
        <span className="brand-mark" aria-hidden="true">{monogram}</span>
        <span className="brand-copy"><strong>{name}</strong><small>AI systems portfolio</small></span>
      </Link>
      <span className="header-note">Projects · systems · evidence</span>
    </header>
  );
}
