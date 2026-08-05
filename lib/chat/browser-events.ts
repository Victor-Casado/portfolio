export const PORTFOLIO_PROMPT_EVENT = "portfolio:prompt";

export type PortfolioPromptDetail = { prompt?: string };

export function dispatchPortfolioPrompt(prompt: string) {
  window.dispatchEvent(new CustomEvent<PortfolioPromptDetail>(PORTFOLIO_PROMPT_EVENT, {
    detail: { prompt },
  }));
}
