"use client";

import { useId, useRef, useState } from "react";
import type { Profile, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowUpRight } from "./icons";

type ContactButtonProps = {
  profile: Pick<Profile, "email" | "linkedinUrl">;
  copy: SiteCopy["home"];
  className?: string;
  children: React.ReactNode;
};

export function ContactButton({ profile, copy, className, children }: ContactButtonProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const emailRef = useRef<HTMLAnchorElement>(null);
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  if (!profile.email) return null;

  const close = () => dialogRef.current?.close();
  const linkedinHandle = profile.linkedinUrl.replace(/\/$/, "").split("/").pop();
  const copyEmail = () => Promise.resolve().then(() => navigator.clipboard.writeText(profile.email)).then(() => setCopied(true), () => {
    // Without clipboard access, select the address and copy it the older way.
    if (!emailRef.current) return;
    getSelection()?.selectAllChildren(emailRef.current);
    if (document.execCommand("copy")) setCopied(true);
  });

  return <>
    <button type="button" className={className} onClick={() => { setCopied(false); dialogRef.current?.showModal(); }}>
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
        <dl>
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
        </dl>
      </div>
    </dialog>
  </>;
}
