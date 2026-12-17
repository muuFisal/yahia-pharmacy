import React, { useState } from 'react';
import { ToastProvider } from '../../components/ui/Toast/ToastProvider';
import { LanguageProvider } from './LanguageProvider';
import { ThemeProvider } from './ThemeProvider';
import { BrandingProvider } from './BrandingProvider';
import { FontProvider } from './FontProvider';
import { LoadingProvider } from './LoadingProvider';

/**
 * Language > Theme > Branding > Font > Toast > Loading overlay.
 * Branding reports whether the settings fetch is still pending so the loading
 * overlay (innermost) can cover the first paint.
 */
export const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settingsPending, setSettingsPending] = useState(true);
  return (
    <LanguageProvider>
      <ThemeProvider>
        <BrandingProvider onPendingChange={setSettingsPending}>
          <FontProvider>
            <ToastProvider>
              <LoadingProvider settingsPending={settingsPending}>{children}</LoadingProvider>
            </ToastProvider>
          </FontProvider>
        </BrandingProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
};
