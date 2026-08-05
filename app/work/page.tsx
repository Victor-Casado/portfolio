import { PortfolioChat } from "@/components/portfolio-chat";
import { ProjectCard } from "@/components/project-card";
import { SiteHeader } from "@/components/site-header";
import { TunePanel } from "@/components/softclay-controls";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function WorkPage() {
  const portfolio = await getPortfolioContent().readPublished();
  const technologies = [...new Set(portfolio.projects.flatMap((project) => project.tech))];
  return <>
    <SiteHeader name={portfolio.profile.name} availability={portfolio.profile.availability} />
    <main className="soft-page work-feed-page">
      <span className="soft-label">Ranked feed</span>
      <div className="work-feed">
        <aside><TunePanel technologies={technologies} /><nav className="jump-card" aria-label="Jump to"><span className="soft-label">Jump to</span><a href="/assistant">🤖 Assistant</a><a href="/experience">💼 Experience</a><a href="/skills">🧰 Skills</a></nav></aside>
        <section className="work-thread" aria-labelledby="work-feed-title">
          <div className="thread-user">AI systems · product reliability · published evidence</div>
          <h1 id="work-feed-title">Here’s the most relevant work for that — strongest first:</h1>
          <p className="tool-call">⚙ ranked {portfolio.projects.length} → {portfolio.projects.length} shown</p>
          {portfolio.projects.map((project, index) => <ProjectCard project={project} rank={index + 1} key={project.id} />)}
        </section>
      </div>
    </main>
    <PortfolioChat welcome={portfolio.chat.welcome} prompts={portfolio.chat.prompts} />
  </>;
}
