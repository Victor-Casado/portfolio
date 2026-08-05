import { PortfolioChat } from "@/components/portfolio-chat";
import { SiteHeader } from "@/components/site-header";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function ExperiencePage() {
  const portfolio = await getPortfolioContent().readPublished();
  return <><SiteHeader name={portfolio.profile.name} availability={portfolio.profile.availability} /><main className="soft-page content-page"><span className="soft-label">Experience</span><h1>Building across the stack.</h1><div className="experience-cards">{portfolio.experience.map((item) => <article key={item.id}><header><div><h2>{item.role}</h2><strong>{item.organization}</strong></div><span>{item.period}</span></header><p>{item.summary}</p><ul>{item.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}</ul><div className="tech-list">{item.tech.map((tech) => <span key={tech}>{tech}</span>)}</div></article>)}</div></main><PortfolioChat welcome={portfolio.chat.welcome} prompts={portfolio.chat.prompts} /></>;
}
