import { PortfolioChat } from "@/components/portfolio-chat";
import { SiteHeader } from "@/components/site-header";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

const loop = [
  ["🧩", "Ground", "Reads the published portfolio snapshot and the current conversation."],
  ["🔎", "Select", "Chooses the records and presentation that best support the answer."],
  ["🛠️", "Call", "Uses typed OpenRouter tools instead of generating interface markup."],
  ["✅", "Verify", "Validates record IDs and hydrates every visible fact from the database."],
  ["📤", "Present", "Shows cards, comparisons, contact actions, or a role-fit form."],
];

export default async function AssistantPage() {
  const portfolio = await getPortfolioContent().readPublished();
  return <>
    <SiteHeader name={portfolio.profile.name} availability={portfolio.profile.availability} />
    <main className="soft-page assistant-page">
      <span className="soft-label">Deep dive</span>
      <header><span className="assistant-mark">🤖</span><div><h1>Portfolio Assistant</h1><p>An OpenRouter-backed guide that answers with real portfolio records, interactive cards, and deterministic safeguards.</p></div></header>
      <section><span className="soft-label">The loop</span><div className="loop-grid">{loop.map(([icon, name, description], index) => <article key={name}><i>{index + 1}</i><span>{icon}</span><h2>{name}</h2><p>{description}</p></article>)}</div></section>
      <div className="assistant-columns"><section><span className="soft-label">Tools it can call</span><div className="tool-grid">{["project.search", "project.cards", "project.compare", "experience.show", "contact.open", "role-fit.form"].map((tool) => <article key={tool}><strong>{tool}</strong><p>Validated against the published portfolio snapshot.</p></article>)}</div></section><section><span className="soft-label">Guardrails</span><div className="guardrail-card">{["Published records only", "No model-generated HTML or links", "Unknown IDs are discarded", "Useful fallback without OpenRouter"].map((guardrail) => <p key={guardrail}>✓ {guardrail}</p>)}</div></section></div>
    </main>
    <PortfolioChat welcome={portfolio.chat.welcome} prompts={portfolio.chat.prompts} />
  </>;
}
