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
          <div className="hero-introduction">
            <div className="hero-copy">
              <div className="soft-label">An interactive engineering portfolio</div>
              <h1 id="hero-title">Meet {portfolio.profile.name} through the systems he has built.</h1>
              <p className="hero-role">{portfolio.profile.roleLine}</p>
            </div>
            <dl className="hero-proof" aria-label="Portfolio summary">
              <div><dt>{portfolio.projects.length}</dt><dd>documented projects</dd></div>
              <div><dt>{featuredProjects.length}</dt><dd>featured systems</dd></div>
              <div><dt>NYC</dt><dd>based in New York</dd></div>
            </dl>
          </div>
          <PortfolioChat
            ownerName={portfolio.profile.name}
            welcome={portfolio.chat.welcome}
            prompts={portfolio.chat.prompts}
            starterProjects={starterProjects}
          />
          <div className="hero-context"><span className="soft-label">About Victor</span><strong>{portfolio.profile.headline}</strong><p>{portfolio.profile.intro}</p></div>
          {portfolio.profile.resumeUrl && <a className="hero-resume-link" href={portfolio.profile.resumeUrl} target="_blank" rel="noreferrer">Résumé <ArrowUpRight /></a>}
        </section>

        <section className="contact-section" id="contact" aria-labelledby="contact-title">
          <div><span className="soft-label">Continue the conversation</span><h2 id="contact-title">Ask for the evidence that matters to you.</h2><p>The guide can compare projects, assess role fit, or surface a relevant case study. Victor&apos;s verified profile is available on LinkedIn.</p></div>
          <div className="hero-actions">
            <a className="soft-button primary" href="#portfolio-chat">Ask the portfolio <ArrowUpRight /></a>
            {portfolio.profile.email ? <a className="soft-button primary" href={`mailto:${portfolio.profile.email}`}>Email {portfolio.profile.name}</a> : null}
            {portfolio.profile.linkedinUrl ? <a className="soft-button" href={portfolio.profile.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight /></a> : null}
            {portfolio.profile.githubUrl ? <a className="soft-button" href={portfolio.profile.githubUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a> : null}
          </div>
        </section>
      </main>
      <footer className="site-footer soft-page"><span>© {new Date().getFullYear()} {portfolio.profile.name}</span><span>Built as a conversation, supported by documented work.</span></footer>
    </>
  );
}
