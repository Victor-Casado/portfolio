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

export function UnpublishedPortfolio({ copy }: { copy: PortfolioEmptyStateProps }) {
  return (
    <PortfolioEmptyState
      label={copy.label}
      title={copy.title}
      description={copy.description}
    />
  );
}
