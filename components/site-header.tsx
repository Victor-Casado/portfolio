import Link from "next/link";

export function SiteHeader({ name }: { name: string }) {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label={`${name}, home`}>
        <span className="brand-mark" aria-hidden="true" />
        <span className="brand-copy"><strong>{name}</strong><small>Interactive AI portfolio</small></span>
      </Link>
    </header>
  );
}
