import Link from "next/link";

export function SiteHeader({ name }: { name: string }) {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label={`${name}, home`}>
        <span className="brand-mark">VC</span>
        <span>{name}</span>
      </Link>
      <nav aria-label="Primary navigation">
        <Link href="/#work">Work</Link>
        <Link href="/#experience">Experience</Link>
        <Link href="/#contact">Contact</Link>
      </nav>
    </header>
  );
}
