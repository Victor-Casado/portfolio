import type { PortfolioDocument } from "@/lib/portfolio/schema";
import { ArrowUpRight } from "./icons";
import { PortfolioChat } from "./portfolio-chat";
import { SiteHeader } from "./site-header";

type PortfolioHomeProps = {
  portfolio: PortfolioDocument;
};

export function PortfolioHome({ portfolio }: PortfolioHomeProps) {
  const featuredProjects = portfolio.projects.filter((project) => project.featured);
  const starterProjects = (featuredProjects.length ? featuredProjects : portfolio.projects).slice(0, 2);
  const { home } = portfolio.experience;
  const socialLinks = [
    portfolio.profile.linkedinUrl ? { label: home.linkedinLabel, href: portfolio.profile.linkedinUrl } : null,
    portfolio.profile.githubUrl ? { label: home.githubLabel, href: portfolio.profile.githubUrl } : null,
  ].filter((link): link is { label: string; href: string } => link !== null);

  return (
    <>
      <SiteHeader name={portfolio.profile.name} copy={portfolio.experience.header} />
      <main className="soft-page portfolio-home">
        <section className="soft-hero focused-hero chat-first-hero" aria-labelledby="hero-title">
          <div className="hero-introduction">
            <div className="hero-copy">
              <div className="soft-label">{home.eyebrow}</div>
              <h1 id="hero-title">{home.title}</h1>
              <p className="hero-role">{portfolio.profile.roleLine}</p>
            </div>
            <dl className="hero-proof" aria-label={home.summaryLabel}>
              <div><dt>{portfolio.projects.length}</dt><dd>{home.projectCountLabel}</dd></div>
              <div><dt>{featuredProjects.length}</dt><dd>{home.featuredCountLabel}</dd></div>
              <div><dt>{portfolio.profile.location.split(",")[0]}</dt><dd>{home.locationLabel}</dd></div>
            </dl>
          </div>
          <PortfolioChat
            portfolio={portfolio}
            starterProjects={starterProjects}
          />
          <div className="hero-context"><span className="soft-label">{home.aboutLabel}</span><strong>{portfolio.profile.headline}</strong><p>{portfolio.profile.intro}</p></div>
          {portfolio.profile.resumeUrl && <a className="hero-resume-link" href={portfolio.profile.resumeUrl} target="_blank" rel="noreferrer">{home.resumeLabel} <ArrowUpRight /></a>}
        </section>

        {socialLinks.length ? <section className="social-links-section" aria-label={home.socialLinksLabel}>
          {socialLinks.map((link) => <a href={link.href} target="_blank" rel="noreferrer" key={link.label}>{link.label} <ArrowUpRight /></a>)}
        </section> : null}
      </main>
    </>
  );
}
