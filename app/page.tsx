import Link from "next/link";
import { ChatTrigger } from "@/components/chat-trigger";
import { PortfolioChat } from "@/components/portfolio-chat";
import { ProjectCard } from "@/components/project-card";
import { SiteHeader } from "@/components/site-header";
import { ArrowUpRight, Spark } from "@/components/icons";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const portfolio = await getPortfolioContent().readPublished();
  const featured = portfolio.projects.filter((project) => project.featured);

  return (
    <>
      <SiteHeader name={portfolio.profile.name} availability={portfolio.profile.availability} />
      <main className="soft-page">
        <section className="soft-hero focused-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="soft-label">{portfolio.profile.location}</div>
            <h1 id="hero-title">{portfolio.profile.name}</h1>
            <p className="hero-role">{portfolio.profile.roleLine}</p>
            <h2>{portfolio.profile.headline}</h2>
            <p className="hero-intro">{portfolio.profile.intro}</p>
            <div className="hero-actions">
              <Link className="soft-button primary" href="#work"><Spark /> See my work →</Link>
              <ChatTrigger prompt="Give me a concise tour of Victor's strongest published work." />
              <a className="soft-button ghost" href="#contact">Contact ↓</a>
              {portfolio.profile.resumeUrl && <a className="soft-button ghost" href={portfolio.profile.resumeUrl} target="_blank" rel="noreferrer">Résumé <ArrowUpRight /></a>}
            </div>
          </div>
        </section>

        <section className="work-section" id="work" aria-labelledby="work-title">
          <div className="section-heading">
            <div><span className="soft-label">Selected work</span><h2 id="work-title">Systems with evidence behind them.</h2></div>
            <p>{featured.length} {featured.length === 1 ? "project" : "projects"}, selected for engineering depth rather than repository count.</p>
          </div>
          <div className="project-grid">
            {featured.map((project) => <ProjectCard project={project} key={project.id} />)}
          </div>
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
      <PortfolioChat welcome={portfolio.chat.welcome} prompts={portfolio.chat.prompts} />
    </>
  );
}
