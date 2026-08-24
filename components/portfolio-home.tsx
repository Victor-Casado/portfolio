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

  return (
    <>
      <SiteHeader name={portfolio.profile.name} />
      <main className="soft-page portfolio-home">
        <section className="soft-hero focused-hero chat-first-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="soft-label">Interactive AI portfolio · {portfolio.profile.location}</div>
            <h1 id="hero-title">{portfolio.profile.name}</h1>
            <p className="hero-role">{portfolio.profile.roleLine}</p>
          </div>
          <PortfolioChat
            ownerName={portfolio.profile.name}
            welcome={portfolio.chat.welcome}
            prompts={portfolio.chat.prompts}
            starterProjects={starterProjects}
          />
          <div className="hero-context"><strong>{portfolio.profile.headline}</strong><p>{portfolio.profile.intro}</p></div>
          {portfolio.profile.resumeUrl && <a className="hero-resume-link" href={portfolio.profile.resumeUrl} target="_blank" rel="noreferrer">Résumé <ArrowUpRight /></a>}
        </section>

        <section className="contact-section" id="contact" aria-labelledby="contact-title">
          <span className="soft-label">Contact</span>
          <h2 id="contact-title">Have a hard systems problem?</h2>
          <p>Ask the portfolio agent about relevant work, or reach {portfolio.profile.name} directly.</p>
          <div className="hero-actions">
            {portfolio.profile.email ? <a className="soft-button primary" href={`mailto:${portfolio.profile.email}`}>Email {portfolio.profile.name}</a> : null}
            {portfolio.profile.linkedinUrl ? <a className="soft-button" href={portfolio.profile.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight /></a> : null}
            {portfolio.profile.githubUrl ? <a className="soft-button" href={portfolio.profile.githubUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a> : null}
          </div>
        </section>
      </main>
      <footer className="site-footer soft-page"><span>© {new Date().getFullYear()} {portfolio.profile.name}</span><span>Portfolio data and AI guide, kept in sync.</span></footer>
    </>
  );
}
