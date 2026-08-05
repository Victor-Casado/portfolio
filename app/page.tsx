import { PortfolioChat } from "@/components/portfolio-chat";
import { SiteHeader } from "@/components/site-header";
import { ArrowUpRight } from "@/components/icons";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const portfolio = await getPortfolioContent().readPublished();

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
          <PortfolioChat welcome={portfolio.chat.welcome} prompts={portfolio.chat.prompts} />
          <div className="hero-context"><strong>{portfolio.profile.headline}</strong><p>{portfolio.profile.intro}</p></div>
          {portfolio.profile.resumeUrl && <a className="hero-resume-link" href={portfolio.profile.resumeUrl} target="_blank" rel="noreferrer">Résumé <ArrowUpRight /></a>}
        </section>

        <section className="contact-section" id="contact" aria-labelledby="contact-title">
          <span className="soft-label">Contact</span>
          <h2 id="contact-title">Have a hard systems problem?</h2>
          <p>Ask the portfolio agent about relevant work, or reach Victor directly.</p>
          <div className="hero-actions">
            <a className="soft-button primary" href={`mailto:${portfolio.profile.email}`}>Email Victor</a>
            <a className="soft-button" href={portfolio.profile.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight /></a>
            <a className="soft-button" href={portfolio.profile.githubUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a>
          </div>
        </section>
      </main>
      <footer className="site-footer soft-page"><span>© {new Date().getFullYear()} {portfolio.profile.name}</span><span>Portfolio data and AI guide, kept in sync.</span></footer>
    </>
  );
}
