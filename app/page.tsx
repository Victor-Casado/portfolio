import { PortfolioChat } from "@/components/portfolio-chat";
import { ProjectCard } from "@/components/project-card";
import { SiteHeader } from "@/components/site-header";
import { ArrowUpRight, Database, GitBranch, Shield, Spark } from "@/components/icons";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const portfolio = await getPortfolioContent().readPublished();
  const featured = portfolio.projects.filter((project) => project.featured);

  return (
    <>
      <SiteHeader name={portfolio.profile.name} />
      <main>
        <section className="hero shell" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow"><span className="status-dot" /> {portfolio.profile.location}</div>
            <h1 id="hero-title">{portfolio.profile.headline}</h1>
            <p className="hero-intro">{portfolio.profile.intro}</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#work">Explore selected work</a>
              <a className="button button-quiet" href={`mailto:${portfolio.profile.email}`}>
                Start a conversation <ArrowUpRight />
              </a>
            </div>
            <p className="availability">{portfolio.profile.availability}</p>
          </div>
          <aside className="hero-system" aria-label="Engineering approach">
            <div className="system-heading"><Spark /> The reliable AI loop</div>
            <ol>
              <li><Database /><div><strong>Ground</strong><span>Published data and explicit evidence</span></div></li>
              <li><GitBranch /><div><strong>Constrain</strong><span>Typed tools and deterministic gates</span></div></li>
              <li><Shield /><div><strong>Verify</strong><span>Evals, critics, and useful fallbacks</span></div></li>
            </ol>
            <div className="system-footer"><span>Current focus</span><strong>AI systems · product reliability</strong></div>
          </aside>
        </section>

        <section className="work-section shell" id="work" aria-labelledby="work-title">
          <div className="section-heading">
            <div><span className="eyebrow">Selected work</span><h2 id="work-title">Systems with evidence behind them.</h2></div>
            <p>Three projects, selected for engineering depth rather than repository count.</p>
          </div>
          <div className="project-grid">
            {featured.map((project) => <ProjectCard project={project} key={project.id} />)}
          </div>
        </section>

        <section className="approach-section shell" aria-labelledby="approach-title">
          <div className="section-heading compact-heading">
            <div><span className="eyebrow">How I work</span><h2 id="approach-title">Models are one layer, not the whole system.</h2></div>
          </div>
          <div className="principles-grid">
            <article><span>01</span><h3>Deterministic first</h3><p>Exact rules, constraints, and retrieval remain ordinary software so model output cannot redefine product truth.</p></article>
            <article><span>02</span><h3>Evidence attached</h3><p>Every important AI claim is connected to source data, versioned schemas, or a reproducible evaluation artifact.</p></article>
            <article><span>03</span><h3>Failure is designed</h3><p>Timeouts, abstention, validation, and useful non-model fallbacks are part of the primary experience.</p></article>
          </div>
        </section>

        <section className="experience-section shell" id="experience" aria-labelledby="experience-title">
          <div className="section-heading compact-heading">
            <div><span className="eyebrow">Experience</span><h2 id="experience-title">Building across the stack.</h2></div>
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

        <section className="contact-section shell" id="contact" aria-labelledby="contact-title">
          <span className="eyebrow">Contact</span>
          <h2 id="contact-title">Have a hard systems problem?</h2>
          <p>Ask the portfolio agent about relevant work, or reach Victor directly.</p>
          <div className="hero-actions">
            <a className="button button-primary" href={`mailto:${portfolio.profile.email}`}>Email Victor</a>
            <a className="button button-quiet" href={portfolio.profile.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight /></a>
            <a className="button button-quiet" href={portfolio.profile.githubUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a>
          </div>
        </section>
      </main>
      <footer className="site-footer shell"><span>© {new Date().getFullYear()} {portfolio.profile.name}</span><span>Designed around real, published portfolio data.</span></footer>
      <PortfolioChat welcome={portfolio.chat.welcome} prompts={portfolio.chat.prompts} />
    </>
  );
}
