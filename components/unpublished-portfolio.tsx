type PortfolioEmptyStateProps = {
  label: string;
  title: string;
  description: string;
  action?: { href: string; label: string };
};

export function PortfolioEmptyState({
  label,
  title,
  description,
  action,
}: PortfolioEmptyStateProps) {
  return (
    <main className="unpublished-portfolio">
      <section>
        <span className="soft-label">{label}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        {action ? <a className="soft-button primary" href={action.href}>{action.label}</a> : null}
      </section>
    </main>
  );
}

export function UnpublishedPortfolio() {
  return (
    <PortfolioEmptyState
      label="Portfolio"
      title="Portfolio content has not been added yet."
      description="This site stays empty until its owner supplies portfolio information for the repository."
    />
  );
}
