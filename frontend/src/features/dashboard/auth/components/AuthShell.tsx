import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAdminHead } from '@/lib/seo/useAdminHead';
import { Card } from '@/components/ui/Card/Card';
import { useBranding } from '@/hooks/useBranding';
import ThemeSwitcher from '@/components/layout/Navbar/ThemeSwitcher';
import LanguageSwitcher from '@/components/layout/Navbar/LanguageSwitcher';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

/** Shared frame of every signed-out admin screen: ambient background, header actions, branded card. */
export const AuthShell: React.FC<AuthShellProps> = ({ title, subtitle, children }) => {
  const { t } = useTranslation('dashboard');
  const { brandName, settings } = useBranding();
  useAdminHead();

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-canvas dark:bg-canvas p-4 transition-colors duration-300 overflow-hidden">
      {/* physical on purpose: decorative blob, same side in ar/en */}
      <div className="absolute top-[-10%] right-[-5%] w-[450px] h-[450px] bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-5%] w-[450px] h-[450px] bg-secondary/10 dark:bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      <div className="absolute top-4 inset-x-4 flex items-center justify-between z-10 max-w-5xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface/80 dark:bg-glass-surface-80 backdrop-blur-md border border-outline-variant/10 text-xs sm:text-sm font-medium text-on-surface-variant hover:text-primary transition-all active:scale-95 shadow-sm"
        >
          <span className="material-symbols-outlined text-icon-md">arrow_back</span>
          <span>{t('nav.viewSite')}</span>
        </Link>

        <div className="flex items-center gap-1 sm:gap-2 bg-surface/80 dark:bg-glass-surface-80 backdrop-blur-md p-1 rounded-2xl border border-outline-variant/10 shadow-sm">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
      </div>

      <Card className="w-full max-w-md p-8 shadow-2xl border border-outline-variant/10 bg-surface/90 dark:bg-glass-surface-90 backdrop-blur-xl relative z-10 animate-fade-in-up">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-panel-elevated dark:bg-panel-elevated p-2 border border-outline-variant/20 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-primary/15">
            <img
              src={settings?.logo || '/logo-icon.png'}
              alt={brandName}
              className="w-12 h-12 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/logo-icon.png';
              }}
            />
          </div>
          {settings?.tagline && <p className="text-3xs font-medium text-on-surface-variant mb-1">{settings.tagline}</p>}
          <h1 className="text-2xl font-bold font-primary text-on-surface mb-2">{title}</h1>
          <p className="text-xs text-on-surface-variant">{subtitle}</p>
        </div>
        {children}
      </Card>
    </div>
  );
};

export default AuthShell;
