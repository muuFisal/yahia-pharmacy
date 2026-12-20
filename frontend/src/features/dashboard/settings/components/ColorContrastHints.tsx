import React from 'react';
import { useTranslation } from 'react-i18next';
import type { SettingsColorMode } from '@/lib/settingsColors';
import { contrastRatio } from '@/theme/contrast';

const MODES: readonly SettingsColorMode[] = ['light', 'dark'];
/** The admin sets these text colours directly (they are not derived), so a poor pair is only flagged, never blocked. */
const PAIRS = [
  { text: 'onSurface', fill: 'surface' },
  { text: 'onBackground', fill: 'background' },
] as const;
const HEX = /^#[0-9A-Fa-f]{6}$/;
const AA = 4.5;

interface ColorContrastHintsProps {
  colors: Record<SettingsColorMode, Record<string, string>>;
}

/** Non-blocking WCAG warnings for the admin-set text colours against their fills (below 4.5:1). */
export const ColorContrastHints: React.FC<ColorContrastHintsProps> = ({ colors }) => {
  const { t } = useTranslation('dashboard');
  const warnings = MODES.flatMap((mode) =>
    PAIRS.flatMap(({ text, fill }) => {
      const fg = colors[mode][text];
      const bg = colors[mode][fill];
      if (!fg || !bg || !HEX.test(fg) || !HEX.test(bg)) return [];
      const ratio = contrastRatio(fg, bg);
      if (ratio >= AA) return [];
      return [{
        key: `${mode}-${text}`,
        message: t('settings.colors.contrastWarning', {
          text: t(`settings.colors.keys.${text}`),
          fill: t(`settings.colors.keys.${fill}`),
          mode: t(`settings.colors.${mode}`),
          ratio: ratio.toFixed(2),
        }),
      }];
    }),
  );
  if (warnings.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {warnings.map(({ key, message }) => (
        <p key={key} role="status" className="rounded-2xl bg-warning-container dark:bg-warning-container p-3 text-xs text-on-warning-container dark:text-on-warning-container">
          {message}
        </p>
      ))}
    </div>
  );
};
