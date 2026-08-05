import { PortfolioChat } from "@/components/portfolio-chat";
import { SiteHeader } from "@/components/site-header";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function SkillsPage() {
  const portfolio = await getPortfolioContent().readPublished();
  return <><SiteHeader name={portfolio.profile.name} availability={portfolio.profile.availability} /><main className="soft-page content-page"><span className="soft-label">Skills</span><h1>Tools for dependable products.</h1><div className="skill-groups">{portfolio.skills.map((group) => <section key={group.category}><h2><i />{group.category}</h2><div>{group.items.map((skill) => <span key={skill}>{skill}</span>)}</div></section>)}</div></main><PortfolioChat welcome={portfolio.chat.welcome} prompts={portfolio.chat.prompts} /></>;
}
