import React from 'react';
import { useTranslation } from 'react-i18next';
import { WhatsAppIcon } from './WhatsAppIcon';
import { useWhatsApp } from '@/hooks/useWhatsApp';
import { useBranding } from '@/hooks/useBranding';
import { cn } from '@/lib/cn';
import { useConsentBannerVisible } from '@/features/website/privacy/consent';

/** Floating "ask the pharmacist" button: needs the consultation template; the label comes from `messaging.floating_label`. */
export const FloatingWhatsAppButton: React.FC = () => {
  const { t } = useTranslation();
  const { open, consultationMessage } = useWhatsApp();
  const { settings } = useBranding();
  // On a phone the open consent banner fills the bottom of the screen; lifted above it, the button would sit on
  // the hero CTA. It steps aside until the visitor answers the banner (larger screens keep it, lifted).
  const consentBannerOpen = useConsentBannerVisible();
  if (!consultationMessage) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    open(consultationMessage);
  };

  const visibleLabel = settings?.messaging?.floatingLabel;
  const label = visibleLabel ?? t('common:whatsapp.chat');

  return (
    <div
      className={cn(
        'fixed bottom-[calc(1.5rem+var(--consent-banner-offset,0px))] start-6 z-50 transition-[bottom] duration-300 flex items-center group',
        consentBannerOpen && 'max-sm:hidden',
      )}
    >
      <button
        onClick={handleClick}
        className="flex items-center gap-2.5 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-full bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container shadow-xl shadow-primary/30 hover:shadow-2xl hover:shadow-primary/40 border-2 border-on-primary-outline dark:border-on-primary-faint transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer select-none"
        aria-label={label}
        title={label}
      >
        <div className="relative flex items-center justify-center">
          <WhatsAppIcon className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 drop-shadow-xs" />
          <span className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-success-bright border-2 border-panel dark:border-panel animate-ping" />
        </div>
        {visibleLabel && (
          <span className="text-xs sm:text-sm font-bold font-primary hidden md:inline-block pe-1">
            {visibleLabel}
          </span>
        )}
      </button>
    </div>
  );
};

export default FloatingWhatsAppButton;
