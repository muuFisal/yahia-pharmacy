import React from 'react';
import { useTranslation } from 'react-i18next';
import { useBranding } from '@/hooks/useBranding';
import { BrandMark } from './BrandMark';

export const LoadingScreen: React.FC = () => {
  const { t } = useTranslation();
  const { brandName, settings } = useBranding();

  return (
    // The animations live in globals.css (no inline <style>, so a strict CSP needs no style hash).
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-testid="loading-screen"
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-loading-scrim dark:bg-loading-scrim backdrop-blur-xl transition-all duration-500"
    >
      {/* Main Loader Container */}
      <div className="relative flex items-center justify-center w-56 h-56">
        {/* Outer Ring (Clockwise) */}
        <div className="absolute w-48 h-48 rounded-full border-t-2 border-b-2 border-primary/30 dark:border-primary-container/20 animate-orbit-cw"></div>

        {/* Inner Ring (Counter-Clockwise) */}
        <div className="absolute w-40 h-40 rounded-full border-x-2 border-primary dark:border-primary-container animate-orbit-ccw"></div>

        {/* Center Logo Box */}
        <div className="absolute w-28 h-28 bg-panel dark:bg-panel rounded-3xl flex flex-col items-center justify-center shadow-2xl shadow-primary/20 border border-primary/10 animate-pulse-glowing p-2">
          <BrandMark className="w-20 h-20 object-contain" fallbackClassName="w-20 h-20" />
        </div>
      </div>

      {/* Brand Title and Subtitle */}
      <div className="mt-6 text-center flex flex-col gap-2">
        <h2 className="text-headline-md font-display font-bold text-on-surface tracking-wide font-primary">
          {brandName}
        </h2>
        {settings?.tagline && <p className="text-xs font-medium text-on-surface-variant">{settings.tagline}</p>}
        <p className="text-sm font-medium text-primary dark:text-primary-container animate-pulse-text">
          {t('common:loading')}
        </p>
      </div>

      {/* Progress Dots */}
      <div className="flex gap-1.5 mt-8">
        <span className="w-2.5 h-2.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]"></span>
        <span className="w-2.5 h-2.5 rounded-full bg-primary/70 animate-bounce [animation-delay:-0.15s]"></span>
        <span className="w-2.5 h-2.5 rounded-full bg-primary/40 animate-bounce"></span>
      </div>
    </div>
  );
};

export default LoadingScreen;
