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
  const socialLinks = [
    portfolio.profile.linkedinUrl ? { label: "LinkedIn", href: portfolio.profile.linkedinUrl } : null,
    portfolio.profile.githubUrl ? { label: "GitHub", href: portfolio.profile.githubUrl } : null,
  ].filter((link): link is { label: string; href: string } => link !== null);

  return (
    <>
      <SiteHeader name={portfolio.profile.name} />
      <main className="soft-page portfolio-home">
        <section className="soft-hero focused-hero chat-first-hero" aria-labelledby="hero-title">
          <div className="hero-introduction">
            <div className="hero-copy">
              <div className="soft-label">An interactive engineering portfolio</div>
              <h1 id="hero-title">Meet {portfolio.profile.name} through the systems he has built.</h1>
              <p className="hero-role">{portfolio.profile.roleLine}</p>
            </div>
            <dl className="hero-proof" aria-label="Portfolio summary">
              <div><dt>{portfolio.projects.length}</dt><dd>documented projects</dd></div>
              <div><dt>{featuredProjects.length}</dt><dd>featured systems</dd></div>
              <div><dt>{portfolio.profile.location.split(",")[0]}</dt><dd>location</dd></div>
            </dl>
          </div>
          <PortfolioChat
            portfolio={portfolio}
            starterProjects={starterProjects}
          />
          <div className="hero-context"><span className="soft-label">About Victor</span><strong>{portfolio.profile.headline}</strong><p>{portfolio.profile.intro}</p></div>
          {portfolio.profile.resumeUrl && <a className="hero-resume-link" href={portfolio.profile.resumeUrl} target="_blank" rel="noreferrer">Résumé <ArrowUpRight /></a>}
        </section>

        {socialLinks.length ? <section className="social-links-section" aria-label="Social links">
          {socialLinks.map((link) => <a href={link.href} target="_blank" rel="noreferrer" key={link.label}>{link.label} <ArrowUpRight /></a>)}
        </section> : null}
      </main>
      <footer className="site-footer soft-page"><span>© {new Date().getFullYear()} {portfolio.profile.name}</span><span>Built as a conversation, supported by documented work.</span></footer>
    </>
  );
}
