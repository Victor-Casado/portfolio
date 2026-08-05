import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectCaseStudy } from "@/components/project-case-study";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const portfolio = getPortfolioContent();
  if (!isCompletePortfolio(portfolio)) return {};
  const project = portfolio.projects.find((item) => item.slug === slug);
  return project ? { title: project.title, description: project.summary } : {};
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const portfolio = getPortfolioContent();
  if (!isCompletePortfolio(portfolio)) notFound();
  const project = portfolio.projects.find((item) => item.slug === slug);
  if (!project) notFound();

  return <ProjectCaseStudy name={portfolio.profile.name} project={project} backHref="/#portfolio-chat" backLabel="Ask the portfolio" />;
}
