"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  ["Home", "/"],
  ["Portfolio", "/#work"],
  ["Contact", "/#contact"],
] as const;

export function SiteHeader({ name, availability = "Open to opportunities" }: { name: string; availability?: string }) {
  const pathname = usePathname();
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label={`${name}, home`}>
        <span className="brand-mark" aria-hidden="true" />
        <span className="brand-copy"><strong>{name}</strong><small>AI systems + product engineering</small></span>
      </Link>
      <nav aria-label="Primary navigation">
        {navigation.map(([label, href]) => {
          const active =
            (href === "/" && pathname === "/") ||
            (href === "/#work" && pathname.startsWith("/work/"));
          return <Link className={active ? "active" : ""} aria-current={active ? "page" : undefined} href={href} key={href}>{label}</Link>;
        })}
      </nav>
      <span className="nav-availability"><i />{availability.replace("Computer Engineering student · ", "")}</span>
    </header>
  );
}
