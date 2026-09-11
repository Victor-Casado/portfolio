import type { PortfolioDocument } from "@/lib/portfolio/schema";
import { ArrowUpRight } from "./icons";
import { PortfolioChat } from "./portfolio-chat";

type PortfolioHomeProps = {
  portfolio: PortfolioDocument;
};

export function PortfolioHome({ portfolio }: PortfolioHomeProps) {
  const { home } = portfolio.copy;
  const socialLinks = [
    portfolio.profile.linkedinUrl ? { label: home.linkedinLabel, href: portfolio.profile.linkedinUrl } : null,
    portfolio.profile.githubUrl ? { label: home.githubLabel, href: portfolio.profile.githubUrl } : null,
    portfolio.profile.resumeUrl ? { label: home.resumeLabel, href: portfolio.profile.resumeUrl } : null,
  ].filter((link): link is { label: string; href: string } => link !== null);

  return (
    <main className="soft-page portfolio-home">
        <section className="soft-hero focused-hero chat-first-hero" aria-labelledby="hero-title">
          <div className="hero-introduction">
            <div className="hero-copy">
              <h1 className="hero-name" id="hero-title">{home.eyebrow}</h1>
            </div>
          </div>
          <PortfolioChat portfolio={portfolio} />
        </section>

        {socialLinks.length ? <section className="social-links-section" aria-label={home.socialLinksLabel}>
          {socialLinks.map((link) => <a href={link.href} target="_blank" rel="noreferrer" key={link.label}>{link.label} <ArrowUpRight /></a>)}
        </section> : null}
    </main>
  );
}
