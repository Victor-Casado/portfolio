import { MAX_CHAT_MESSAGE_LENGTH } from "@/lib/chat/input";
import { getChatContent } from "@/lib/portfolio/repo-content";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import { ContactButton } from "./contact-dialog";
import { ArrowUpRight } from "./icons";
import { PortfolioChat } from "./portfolio-chat";

type PortfolioHomeProps = {
  portfolio: PortfolioDocument;
};

export function PortfolioHome({ portfolio }: PortfolioHomeProps) {
  const { home } = portfolio.copy;
  const { email, phone, linkedinUrl, resumeUrl } = portfolio.profile;
  const socialLinks = [
    portfolio.profile.linkedinUrl ? { label: home.linkedinLabel, href: portfolio.profile.linkedinUrl } : null,
    portfolio.profile.githubUrl ? { label: home.githubLabel, href: portfolio.profile.githubUrl } : null,
    portfolio.profile.resumeUrl ? { label: home.resumeLabel, href: portfolio.profile.resumeUrl } : null,
  ].filter((link): link is { label: string; href: string } => link !== null);

  return (
    <main className="soft-page portfolio-home">
        <section className="soft-hero focused-hero chat-first-hero">
          <PortfolioChat portfolio={getChatContent(portfolio)} maxMessageLength={MAX_CHAT_MESSAGE_LENGTH} />
        </section>

        {socialLinks.length ? <section className="social-links-section" aria-label={home.socialLinksLabel}>
          {socialLinks.map((link) => <a href={link.href} target="_blank" rel="noreferrer" key={link.label}>{link.label} <ArrowUpRight /></a>)}
          <ContactButton profile={{ email, phone, linkedinUrl, resumeUrl }} copy={home}>{home.contactLabel}</ContactButton>
        </section> : null}
    </main>
  );
}
