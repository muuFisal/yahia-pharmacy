import React from 'react';
import { NavLink } from 'react-router-dom';
import { useBranding } from '../../../hooks/useBranding';
import { cn } from '../../../lib/cn';
import { MenuLinkAnchor } from '../MenuLinkAnchor';

interface NavLinksProps {
  className?: string;
  onLinkClick?: () => void;
  isMobile?: boolean;
}

const MOBILE_LINK = 'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200';
const MOBILE_ACTIVE = 'bg-primary/10 text-primary font-bold dark:bg-primary/15';
const MOBILE_IDLE = 'text-on-surface-variant hover:bg-surface-container-high dark:hover:bg-surface-container hover:text-on-surface';
const DESKTOP_LINK = 'font-body-md text-body-md transition-colors pb-1 border-b-2 border-transparent hover:text-primary';
const DESKTOP_ACTIVE = 'text-primary font-bold border-primary';
const DESKTOP_IDLE = 'text-on-surface-variant';

/** The header menu from `navigation.header_links`; no links (or no settings) renders nothing. */
export const NavLinks: React.FC<NavLinksProps> = ({ className, onLinkClick, isMobile }) => {
  const { settings } = useBranding();
  const links = settings?.navigation?.headerLinks ?? [];
  if (links.length === 0) return null;

  const linkClass = (isActive: boolean): string =>
    isMobile
      ? cn(MOBILE_LINK, isActive ? MOBILE_ACTIVE : MOBILE_IDLE)
      : cn(DESKTOP_LINK, isActive ? DESKTOP_ACTIVE : DESKTOP_IDLE);

  return (
    <div className={cn('flex items-center gap-8', className)}>
      {links.map((link, index) => {
        const content = (
          <>
            {isMobile && link.icon && (
              <span aria-hidden="true" className="material-symbols-outlined text-icon-lg" style={{ fontVariationSettings: "'FILL' 0" }}>
                {link.icon}
              </span>
            )}
            {link.label}
          </>
        );
        if (link.type === 'url') {
          return (
            <MenuLinkAnchor key={`${index}:${link.href}`} link={link} onClick={onLinkClick} className={linkClass(false)}>
              {content}
            </MenuLinkAnchor>
          );
        }
        return (
          <NavLink
            key={`${index}:${link.href}`}
            to={link.href}
            end={link.href === '/'}
            onClick={onLinkClick}
            className={({ isActive }) => linkClass(isActive)}
          >
            {content}
          </NavLink>
        );
      })}
    </div>
  );
};
export default NavLinks;
