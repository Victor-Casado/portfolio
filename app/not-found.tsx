import { PortfolioEmptyState } from "@/components/unpublished-portfolio";

export default function NotFoundPage() {
  return (
    <PortfolioEmptyState
      label="404"
      title="Page not found."
      description="The requested page is not part of this portfolio."
      action={{ href: "/", label: "Return to portfolio" }}
    />
  );
}
