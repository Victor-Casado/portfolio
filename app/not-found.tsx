import { PortfolioEmptyState } from "@/components/unpublished-portfolio";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";

export default function NotFoundPage() {
  const { notFound } = getPortfolioContent().experience.states;
  return (
    <PortfolioEmptyState
      label={notFound.label}
      title={notFound.title}
      description={notFound.description}
      action={{ href: "/", label: notFound.actionLabel }}
    />
  );
}
