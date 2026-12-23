import { PortfolioEmptyState } from "@/components/unpublished-portfolio";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";

// The heading ends in a period; a tab title should not.
export const metadata = { title: getPortfolioContent().copy.states.notFound.title.replace(/\.$/, "") };

export default function NotFoundPage() {
  const { notFound } = getPortfolioContent().copy.states;
  return (
    <PortfolioEmptyState
      label={notFound.label}
      title={notFound.title}
      description={notFound.description}
      action={{ href: "/", label: notFound.actionLabel }}
    />
  );
}
