import React, { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandingContext } from '@/app/context';
import { useNavigate } from 'react-router-dom';
import { useSeo } from '@/lib/seo/useSeo';

interface NotFoundPageProps {
  /** Set when an unknown content page was requested: its path becomes the (noindex) canonical. */
  requestedPath?: string;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ requestedPath }) => {
  const { t } = useTranslation('common');
  // The error boundary can sit above the provider: fall back to the neutral default name.
  const brandName = useContext(BrandingContext)?.brandName ?? t('appName');
  const navigate = useNavigate();
  // Same head as the server: an unknown content page keeps its path, any other unknown path points home; both noindex.
  // The tab says what happened ("page not found | site") instead of keeping the previous page's title.
  const documentTitle = t('errors.notFound.documentTitle', { site: brandName });
  useSeo(
    requestedPath
      ? { path: requestedPath, notFound: true, fullTitle: documentTitle }
      : { path: '/', noindex: true, fullTitle: documentTitle },
  );

  return (
    <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-gradient-to-br from-error-page-from dark:from-error-page-from to-error-page-to dark:to-error-page-to px-6 py-12 relative overflow-hidden transition-colors duration-300">
      {/* Dynamic Glowing Blobs in Background — physical on purpose: same side in ar/en */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 dark:bg-primary/5 rounded-full blur-3xl animate-pulse pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-ambient-accent/10 dark:bg-ambient-accent/5 rounded-full blur-3xl animate-pulse pointer-events-none" />

      {/* Main Glassmorphic Container Card */}
      <div className="max-w-lg w-full bg-glass-panel dark:bg-glass-panel backdrop-blur-xl border border-outline-variant/10 dark:border-outline-soft shadow-2xl rounded-3xl p-10 flex flex-col items-center text-center relative z-10">
        
        {/* Animated 404 graphic. The icon badge sits in flow above the digits (same in ar/en): a corner overlay
            covered the digits, and the bounce (up to a quarter of the digits' height) stays clear of the gap. */}
        <div className="mb-8 flex flex-col items-center gap-6 select-none">
          <div className="w-12 h-12 bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-container rounded-full border border-primary/20 flex items-center justify-center shadow-lg animate-pulse">
            <span aria-hidden="true" className="material-symbols-outlined text-icon-2xl">explore_off</span>
          </div>
          <div className="text-display-code font-black text-transparent bg-clip-text bg-gradient-to-br from-primary to-primary-container dark:from-primary-container dark:to-primary leading-none tracking-tighter opacity-90 drop-shadow-md select-none animate-bounce" style={{ animationDuration: '3s' }}>
            {t('errors.notFound.code')}
          </div>
        </div>

        {/* Content Title */}
        <h2 className="font-display-lg text-headline-md font-extrabold text-on-surface dark:text-white leading-tight">
          {t('errors.notFound.title')}
        </h2>

        {/* Content Description */}
        <p className="text-sm text-on-surface-variant dark:text-on-surface-variant mt-4 mb-8 leading-relaxed max-w-sm font-medium">
          {t('errors.notFound.subtitle')}
        </p>

        {/* Action Button */}
        <button
          onClick={() => navigate('/')}
          className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-primary to-primary-container active:scale-[0.98] text-white font-bold text-sm rounded-2xl shadow-lg shadow-primary/25 cursor-pointer transition-all duration-200"
        >
          {/* One glyph, mirrored by direction (the page's dir), instead of an isRTL ternary. */}
            <span aria-hidden="true" className="material-symbols-outlined text-icon-lg rtl:-scale-x-100">arrow_back</span>
          {t('errors.notFound.backButton')}
        </button>
      </div>

      {/* Decorative Brand Footer */}
      <div className="absolute bottom-6 text-center z-10">
        <p className="text-xs text-text-subtle dark:text-text-subtle font-semibold tracking-wider uppercase opacity-50">
          {brandName}
        </p>
      </div>
    </div>
  );
};

export default NotFoundPage;
