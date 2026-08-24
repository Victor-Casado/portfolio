import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectCaseStudy } from "@/components/project-case-study";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";

type Props = { params: Promise<{ slug: string }> };

function getProjectContext(slug: string) {
  const portfolio = getPortfolioContent();
  if (!isCompletePortfolio(portfolio)) return null;
  const project = portfolio.projects.find((item) => item.slug === slug);
  return project ? { portfolio, project } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const context = getProjectContext(slug);
  return context
    ? { title: context.project.title, description: context.project.summary }
    : {};
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const context = getProjectContext(slug);
  if (!context) notFound();

  return <ProjectCaseStudy name={context.portfolio.profile.name} project={context.project} copy={context.portfolio.experience} backHref="/#portfolio-chat" />;
}
