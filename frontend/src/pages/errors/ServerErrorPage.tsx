import React, { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandingContext } from '@/app/context';

interface ServerErrorPageProps {
  onRetry?: () => void;
}

export const ServerErrorPage: React.FC<ServerErrorPageProps> = ({ onRetry }) => {
  const { t } = useTranslation('common');
  // The error boundary can sit above the provider: fall back to the neutral default name.
  const brandName = useContext(BrandingContext)?.brandName ?? t('appName');

  return (
    <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-gradient-to-br from-error-page-from dark:from-error-page-from to-error-page-to dark:to-error-page-to px-6 py-12 relative overflow-hidden transition-colors duration-300">
      <div className="absolute top-1/4 start-1/4 w-72 h-72 bg-primary/10 dark:bg-primary/5 rounded-full blur-3xl animate-pulse pointer-events-none" />
      <div className="absolute bottom-1/4 end-1/4 w-80 h-80 bg-error-accent/10 dark:bg-error-accent/5 rounded-full blur-3xl animate-pulse pointer-events-none" />

      <div className="max-w-lg w-full bg-glass-panel dark:bg-glass-panel backdrop-blur-xl border border-outline-variant/10 dark:border-outline-soft shadow-2xl rounded-3xl p-10 flex flex-col items-center text-center relative z-10">
        <div className="relative mb-8 select-none">
          <div className="text-display-code font-black text-transparent bg-clip-text bg-gradient-to-br from-primary to-primary-container dark:from-primary-container dark:to-primary leading-none tracking-tighter opacity-90 drop-shadow-md">
            {t('errors.serverError.code')}
          </div>
          <div className="absolute -top-4 -end-4 w-12 h-12 bg-error-accent/10 text-error dark:text-error rounded-full border border-error-accent/20 flex items-center justify-center shadow-lg">
            <span aria-hidden="true" className="material-symbols-outlined text-icon-2xl">error</span>
          </div>
        </div>

        <h1 className="font-display-lg text-headline-md font-extrabold text-on-surface dark:text-white leading-tight">
          {t('errors.serverError.title')}
        </h1>
        <p className="text-sm text-on-surface-variant dark:text-on-surface-variant mt-4 mb-8 leading-relaxed max-w-sm font-medium">
          {t('errors.serverError.subtitle')}
        </p>

        <div className="w-full flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-primary to-primary-container active:scale-[0.98] text-on-primary font-bold text-sm rounded-2xl shadow-lg shadow-primary/25 cursor-pointer transition-all duration-200"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-icon-lg">refresh</span>
            {t('errors.serverError.retryButton')}
          </button>
          {/* Plain anchor: this page can render outside the router context */}
          <a
            href="/"
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 bg-surface-container-high text-on-surface font-bold text-sm rounded-2xl border border-outline-variant/30 hover:bg-surface-container-highest transition-all duration-200"
          >
            {/* One glyph, mirrored by direction (the page's dir), instead of an isRTL ternary. */}
            <span aria-hidden="true" className="material-symbols-outlined text-icon-lg rtl:-scale-x-100">arrow_back</span>
            {t('errors.notFound.backButton')}
          </a>
        </div>
      </div>

      <div className="absolute bottom-6 text-center z-10">
        <p className="text-xs text-text-subtle dark:text-text-subtle font-semibold tracking-wider uppercase opacity-50">
          {brandName}
        </p>
      </div>
    </div>
  );
};

export default ServerErrorPage;
