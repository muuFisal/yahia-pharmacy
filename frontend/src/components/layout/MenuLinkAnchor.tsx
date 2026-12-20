import React from 'react';
import type { MenuLink } from '../../app/context';
import { safeHttpsUrl } from '../../lib/safeUrl';

interface MenuLinkAnchorProps {
  link: MenuLink;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}

/**
 * An external (`url`) menu link: a new tab with `rel="noopener noreferrer"`. Only https addresses render;
 * anything else (the mapper already drops it) renders nothing rather than an unsafe href.
 */
export const MenuLinkAnchor: React.FC<MenuLinkAnchorProps> = ({ link, className, onClick, children }) => {
  const href = safeHttpsUrl(link.href);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={className}>
      {children}
    </a>
  );
};

export default MenuLinkAnchor;
