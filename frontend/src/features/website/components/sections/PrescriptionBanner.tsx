import React from 'react';
import { Container } from '@/components/ui/Container/Container';
import { Button } from '@/components/ui/Button/Button';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useWhatsApp } from '@/hooks/useWhatsApp';
import { useBranding } from '@/hooks/useBranding';

export const PrescriptionBanner: React.FC = () => {
  const { open, prescriptionMessage } = useWhatsApp();
  const { settings } = useBranding();
  // Settings copy only: without the `home` group (API down / older backend) the banner stays out.
  const banner = settings?.home?.prescriptionBanner;
  if (!banner || !banner.visible) return null;

  return (
    <section className="py-8 md:py-12">
      <Container>
        <div className="relative rounded-[32px] overflow-hidden bg-primary text-on-primary p-6 sm:p-10 md:p-12 shadow-xl shadow-primary/20">
          {/* Decorative Patterns: pushed half off their corners in both directions (logical), so they stay clear of the text */}
          <div className="absolute top-0 end-0 w-80 h-80 bg-on-primary-faint rounded-full blur-2xl pointer-events-none -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
          <div className="absolute bottom-0 start-0 w-60 h-60 bg-black/10 rounded-full blur-xl pointer-events-none translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Text details (8 cols) */}
            <div className="lg:col-span-8 flex flex-col gap-3 text-start">
              {banner.pill && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-on-primary text-xs font-bold self-start border border-on-primary-line">
                  <span className="material-symbols-outlined text-icon-sm">receipt_long</span>
                  <span>{banner.pill}</span>
                </div>
              )}

              {banner.title && (
                <h3 className="text-2xl sm:text-3xl md:text-4xl font-extrabold leading-tight">
                  {banner.title}
                </h3>
              )}

              {banner.subtitle && (
                <p className="text-sm sm:text-base text-on-primary max-w-2xl leading-relaxed">
                  {banner.subtitle}
                </p>
              )}

              {banner.checks.length > 0 && (
                <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-on-primary pt-2 font-medium">
                  {banner.checks.map((check, index) => (
                    <span key={index} className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-icon-md">check_circle</span>
                      {check}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* CTA Button (4 cols) */}
            <div className="lg:col-span-4 flex flex-col items-start lg:items-end justify-center">
              {banner.ctaLabel && prescriptionMessage && (
              <Button
                size="lg"
                onClick={() => open(prescriptionMessage)}
                className="bg-white hover:bg-banner-cta-hover text-banner-cta-text border-0 shadow-2xl shadow-black/20 hover:scale-105 transition-all duration-300 gap-2.5 font-bold text-base w-full sm:w-auto group"
              >
                <WhatsAppIcon className="w-6 h-6" />
                <span>{banner.ctaLabel}</span>
              </Button>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};

export default PrescriptionBanner;
