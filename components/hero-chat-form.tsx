"use client";

import { useState } from "react";
import { dispatchPortfolioPrompt } from "@/lib/chat/browser-events";
import { Send, Spark } from "./icons";

export function HeroChatForm() {
  const [question, setQuestion] = useState("");

  function submitQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = question.trim();
    if (!prompt) return;
    dispatchPortfolioPrompt(prompt);
    setQuestion("");
  }

  return (
    <div className="hero-chat-panel">
      <div className="hero-chat-heading"><Spark /><span>Ask the portfolio</span><small>Grounded in published work</small></div>
      <form className="hero-chat-form" onSubmit={submitQuestion}>
        <label className="sr-only" htmlFor="hero-portfolio-question">Ask Victor&apos;s portfolio</label>
        <input
          id="hero-portfolio-question"
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about projects, AI systems, or role fit…"
          value={question}
        />
        <button type="submit" aria-label="Ask the portfolio" disabled={!question.trim()}><Send /></button>
      </form>
      <p>The guide can surface project cards, comparisons, contact actions, and role-fit forms from the portfolio database.</p>
    </div>
  );
}
