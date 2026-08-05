"use client";

import { useMemo, useState } from "react";
import { Spark } from "./icons";

function askPortfolio(prompt: string) {
  window.dispatchEvent(new CustomEvent("portfolio:prompt", { detail: { prompt } }));
}

export function TunePanel({ technologies }: { technologies: string[] }) {
  const roles = ["AI systems", "Product", "Backend", "Systems"];
  const [role, setRole] = useState("AI systems");
  const [selected, setSelected] = useState<string[]>(technologies.slice(0, 3));
  const visibleTechnologies = useMemo(() => technologies.slice(0, 6), [technologies]);

  function toggle(technology: string) {
    setSelected((current) => current.includes(technology)
      ? current.filter((item) => item !== technology)
      : [...current, technology].slice(-4));
  }

  return <aside className="tune-panel" aria-label="Tune portfolio recommendations">
    <h2><Spark /> Tune what you see</h2>
    <fieldset><legend>Role focus</legend><div className="chip-row">{roles.map((item) => <button className={role === item ? "chip active" : "chip"} aria-pressed={role === item} onClick={() => setRole(item)} key={item}>{role === item && "✓ "}{item}</button>)}</div></fieldset>
    <fieldset><legend>Must include</legend><div className="chip-row">{visibleTechnologies.map((item) => <button className={selected.includes(item) ? "chip active" : "chip"} aria-pressed={selected.includes(item)} onClick={() => toggle(item)} key={item}>{selected.includes(item) && "✓ "}{item}</button>)}</div></fieldset>
    <button className="soft-button primary tune-action" onClick={() => askPortfolio(`Rank Victor's published work for a ${role} role${selected.length ? ` using ${selected.join(", ")}` : ""}. Show the strongest supporting project cards.`)}><Spark /> Ask AI to rank his work →</button>
    <p>✦ The assistant ranks published projects to match what you pick.</p>
  </aside>;
}

export function AskPanel({ prompts }: { prompts: string[] }) {
  const [question, setQuestion] = useState("");
  function submit(prompt: string) {
    if (!prompt.trim()) return;
    askPortfolio(prompt.trim());
    setQuestion("");
  }

  return <section className="ask-panel" aria-labelledby="ask-title">
    <div className="ask-heading"><div><span className="soft-label">Ask the site</span><h2 id="ask-title">OpenRouter can navigate the portfolio with you.</h2></div><span className="model-badge">Grounded guide</span></div>
    <form onSubmit={(event) => { event.preventDefault(); submit(question); }}><textarea aria-label="Ask the portfolio" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about the strongest AI project, production depth, or role fit." /><button className="soft-button primary" type="submit">Ask ↗</button></form>
    <div className="ask-prompts">{prompts.slice(0, 4).map((prompt) => <button onClick={() => submit(prompt)} key={prompt}>{prompt}</button>)}</div>
  </section>;
}
