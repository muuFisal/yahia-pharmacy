import React from 'react';

interface ContactLineProps {
  icon: string;
  text: string;
  /** Already validated external URL (safeExternalUrl); the line becomes a link when present. */
  href?: string | null;
  /** External links open in a new tab; tel:/mailto: links do not. Default true. */
  external?: boolean;
}

/** One icon + text row in the footer contact column; plain text, optionally linked. */
export const ContactLine: React.FC<ContactLineProps> = ({ icon, text, href, external = true }) => {
  const body = (
    <>
      <span className="material-symbols-outlined text-primary text-icon-md shrink-0">{icon}</span>
      <span>{text}</span>
    </>
  );
  const className = 'text-on-surface-variant font-body-md text-sm flex items-start gap-2';
  return href ? (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`${className} hover:text-primary transition-colors hover:underline`}
    >
      {body}
    </a>
  ) : (
    <p className={className}>{body}</p>
  );
};
