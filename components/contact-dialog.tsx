"use client";

import { useId, useRef, useState } from "react";
import type { Profile, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowUpRight } from "./icons";

type ContactProps = {
  profile: Pick<Profile, "email" | "linkedinUrl">;
  copy: SiteCopy["home"];
};

type ContactDetailsProps = ContactProps & {
  /** Adds phone and résumé rows, for the chat's contact card. */
  phone?: string;
  resumeUrl?: string;
};

type ContactButtonProps = ContactProps & {
  className?: string;
  children: React.ReactNode;
};

/** Email with a copy button, LinkedIn, and optionally the phone and résumé. Shared by the contact dialog and the chat's contact card. */
export function ContactDetails({ profile, copy, phone, resumeUrl }: ContactDetailsProps) {
  const emailRef = useRef<HTMLAnchorElement>(null);
  const [copied, setCopied] = useState(false);
  const linkedinHandle = profile.linkedinUrl.replace(/\/$/, "").split("/").pop();
  const copyEmail = () => Promise.resolve().then(() => navigator.clipboard.writeText(profile.email)).then(() => setCopied(true), () => {
    // Without clipboard access, select the address and copy it the older way.
    if (!emailRef.current) return;
    getSelection()?.selectAllChildren(emailRef.current);
    if (document.execCommand("copy")) setCopied(true);
  });

  return <dl>
    {/* Phone comes first so it shows without scrolling on small screens.
        Its link adds the US country code if the number has none. */}
    {phone ? <div className="contact-row">
      <dt>{copy.phoneLabel}</dt>
      <dd><a href={`tel:${phone.replace(/[^\d+]/g, "").replace(/^(?!\+)1?/, "+1")}`}>{phone}</a></dd>
    </div> : null}
    <div className="contact-row">
      <dt>{copy.emailLabel}</dt>
      <dd>
        <a ref={emailRef} href={`mailto:${profile.email}`}>{profile.email}</a>
        <button type="button" className="contact-copy" onClick={() => void copyEmail()}>
          <span aria-live="polite">{copied ? copy.copiedLabel : copy.copyLabel}</span>
        </button>
      </dd>
    </div>
    {profile.linkedinUrl ? <div className="contact-row">
      <dt>{copy.linkedinLabel}</dt>
      <dd><a href={profile.linkedinUrl} target="_blank" rel="noreferrer">{linkedinHandle} <ArrowUpRight /></a></dd>
    </div> : null}
    {resumeUrl ? <div className="contact-row">
      <dt>{copy.resumeLabel}</dt>
      <dd><a href={resumeUrl} target="_blank" rel="noreferrer">{resumeUrl.split("/").pop()} <ArrowUpRight /></a></dd>
    </div> : null}
  </dl>;
}

export function ContactButton({ profile, copy, className, children }: ContactButtonProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Each opening starts with "Copy", not the last "Copied".
  const [openCount, setOpenCount] = useState(0);
  if (!profile.email) return null;

  const close = () => dialogRef.current?.close();

  return <>
    <button type="button" className={className} onClick={() => { setOpenCount((count) => count + 1); dialogRef.current?.showModal(); }}>
      {children}
    </button>
    <dialog
      ref={dialogRef}
      className="contact-dialog"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="contact-panel">
        <h2 id={titleId}>{copy.contactTitle}</h2>
        <button className="cs-close" type="button" aria-label={copy.closeLabel} onClick={close}>
          <span aria-hidden="true">×</span>
        </button>
        <ContactDetails key={openCount} profile={profile} copy={copy} />
      </div>
    </dialog>
  </>;
}
