"use client";

import { useId, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { formatFullPhone, phoneHref } from "@/lib/portfolio/format";
import type { Profile, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowUpRight, Mail, Phone } from "./icons";

type ContactProps = {
  profile: Pick<Profile, "email" | "linkedinUrl" | "phone" | "resumeUrl">;
  copy: SiteCopy["home"];
};

type ContactButtonProps = ContactProps & {
  className?: string;
  /** Lets something else open this dialog too. */
  dialogRef?: React.RefObject<HTMLDialogElement | null>;
  onClose?: () => void;
  children: React.ReactNode;
};

/** Phone and email with copy buttons, LinkedIn, and the résumé. Shared by the contact dialog and the chat's contact card. */
export function ContactDetails({ profile, copy }: ContactProps) {
  const { email, phone, resumeUrl } = profile;
  // Label of the row copied last, so only one button says "Copied".
  const [copied, setCopied] = useState("");
  const linkedinHandle = profile.linkedinUrl.replace(/\/$/, "").split("/").pop();
  const fullPhone = formatFullPhone(phone);

  const copyText = (label: string, text: string, link: Element | null) => Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => setCopied(label), () => {
    // Without clipboard access, select the link and copy the text the older way.
    if (!link) return;
    getSelection()?.selectAllChildren(link);
    const setText = (event: ClipboardEvent) => {
      event.clipboardData?.setData("text/plain", text);
      event.preventDefault();
    };
    document.addEventListener("copy", setText);
    if (document.execCommand("copy")) setCopied(label);
    document.removeEventListener("copy", setText);
  });
  const copyButton = (label: string, text: string) => {
    const isCopied = copied === label;
    return <button type="button" className="contact-copy" aria-label={`${isCopied ? copy.copiedLabel : copy.copyLabel} ${label}`} onClick={(event) => void copyText(label, text, event.currentTarget.previousElementSibling)}>
      {/* Announces "Copied", but not the other button going back to "Copy". */}
      {isCopied ? null : copy.copyLabel}<span aria-live="polite">{isCopied ? copy.copiedLabel : null}</span>
    </button>;
  };

  return <dl>
    {/* Phone comes first so it shows without scrolling on small screens. */}
    {phone ? <div className="contact-row">
      <dt>{copy.phoneLabel}</dt>
      <dd>
        <a href={phoneHref(phone)}>{phone} <Phone /></a>
        {copyButton(copy.phoneLabel, fullPhone)}
      </dd>
    </div> : null}
    <div className="contact-row">
      <dt>{copy.emailLabel}</dt>
      <dd>
        <a href={`mailto:${email}`}>{email} <Mail /></a>
        {copyButton(copy.emailLabel, email)}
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

export function openContactDialog(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open) return;
  dialog.showModal();
  track("contact_opened");
}

export function ContactButton({ profile, copy, className, dialogRef: sharedRef, onClose, children }: ContactButtonProps) {
  const ownRef = useRef<HTMLDialogElement>(null);
  const dialogRef = sharedRef ?? ownRef;
  const titleId = useId();
  // Each opening starts with "Copy", not the last "Copied".
  const [closeCount, setCloseCount] = useState(0);
  if (!profile.email) return null;

  const close = () => dialogRef.current?.close();

  return <>
    <button type="button" className={className} onClick={() => openContactDialog(dialogRef.current)}>
      {children}
    </button>
    <dialog
      ref={dialogRef}
      className="contact-dialog"
      aria-labelledby={titleId}
      onClose={(event) => {
        setCloseCount((count) => count + 1);
        // If the button that opened this is gone, focus is still on the hidden close button here.
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && event.currentTarget.contains(focused)) focused.blur();
        onClose?.();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="contact-panel">
        <h2 id={titleId}>{copy.contactTitle}</h2>
        <button className="cs-close" type="button" aria-label={copy.closeLabel} onClick={close}>
          <span aria-hidden="true">×</span>
        </button>
        <ContactDetails key={closeCount} profile={profile} copy={copy} />
      </div>
    </dialog>
  </>;
}
