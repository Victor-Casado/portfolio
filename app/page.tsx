import Link from "next/link";
import { PortfolioChat } from "@/components/portfolio-chat";
import { ProjectCard } from "@/components/project-card";
import { SiteHeader } from "@/components/site-header";
import { ArrowUpRight, Spark } from "@/components/icons";
import { AskPanel, TunePanel } from "@/components/softclay-controls";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const portfolio = await getPortfolioContent().readPublished();
  const featured = portfolio.projects.filter((project) => project.featured);
  const technologies = [...new Set(portfolio.projects.flatMap((project) => project.tech))];
  const stats = [
    [String(portfolio.projects.length), "Case studies", "published"],
    [String(featured.length), "Selected work", "curated"],
    [String(technologies.length), "Technologies", "across the stack"],
    [String(portfolio.experience.length), "Experience", "records"],
  ];

  return (
    <>
      <SiteHeader name={portfolio.profile.name} availability={portfolio.profile.availability} />
      <main className="soft-page">
        <section className="soft-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="soft-label">{portfolio.profile.location}</div>
            <h1 id="hero-title">{portfolio.profile.name}</h1>
            <p className="hero-role">{portfolio.profile.roleLine}</p>
            <h2>{portfolio.profile.headline}</h2>
            <p className="hero-intro">{portfolio.profile.intro}</p>
            <div className="hero-actions">
              <Link className="soft-button primary" href="/work"><Spark /> See my work →</Link>
              <Link className="soft-button" href="/assistant">Meet the Assistant</Link>
              <a className="soft-button ghost" href="#contact">Contact ↓</a>
              {portfolio.profile.resumeUrl && <a className="soft-button ghost" href={portfolio.profile.resumeUrl} target="_blank" rel="noreferrer">Résumé <ArrowUpRight /></a>}
            </div>
            <div className="stats-grid">{stats.map(([value, label, note]) => <article key={label}><strong>{value}</strong><span>{label}</span><small>{note}</small></article>)}</div>
          </div>
          <TunePanel technologies={technologies} />
        </section>

        <AskPanel prompts={portfolio.chat.prompts} />

        <section className="work-section" id="work" aria-labelledby="work-title">
          <div className="section-heading">
            <div><span className="soft-label">Selected work</span><h2 id="work-title">Systems with evidence behind them.</h2></div>
            <p>{featured.length} {featured.length === 1 ? "project" : "projects"}, selected for engineering depth rather than repository count.</p>
          </div>
          <div className="project-grid">
            {featured.map((project) => <ProjectCard project={project} key={project.id} />)}
          </div>
        </section>

        <section className="approach-section" aria-labelledby="approach-title">
          <div className="section-heading compact-heading">
            <div><span className="soft-label">How I work</span><h2 id="approach-title">Models are one layer, not the whole system.</h2></div>
          </div>
          <div className="principles-grid">
            <article><span>01</span><h3>Deterministic first</h3><p>Exact rules, constraints, and retrieval remain ordinary software so model output cannot redefine product truth.</p></article>
            <article><span>02</span><h3>Evidence attached</h3><p>Every important AI claim is connected to source data, versioned schemas, or a reproducible evaluation artifact.</p></article>
            <article><span>03</span><h3>Failure is designed</h3><p>Timeouts, abstention, validation, and useful non-model fallbacks are part of the primary experience.</p></article>
          </div>
        </section>

        <section className="experience-section" id="experience" aria-labelledby="experience-title">
          <div className="section-heading compact-heading">
            <div><span className="soft-label">Experience</span><h2 id="experience-title">Building across the stack.</h2></div>
          </div>
          <div className="experience-list">
            {portfolio.experience.map((item) => (
              <article key={item.id}>
                <div className="experience-meta"><span>{item.period}</span><strong>{item.organization}</strong></div>
                <div><h3>{item.role}</h3><p>{item.summary}</p><ul className="tech-list">{item.tech.map((tech) => <li key={tech}>{tech}</li>)}</ul></div>
              </article>
            ))}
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
      <footer className="site-footer soft-page"><span>© {new Date().getFullYear()} {portfolio.profile.name}</span><span>Soft Clay experience · published portfolio data.</span></footer>
      <PortfolioChat welcome={portfolio.chat.welcome} prompts={portfolio.chat.prompts} />
    </>
  );
}
