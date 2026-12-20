import React from 'react';
import { useTranslation } from 'react-i18next';
import type { SettingsColorMode } from '@/lib/settingsColors';

const HEX = /^#[0-9a-fA-F]{6}$/;
/** Neutral picker value while the text field holds something that is not a full hex color. */
const PICKER_FALLBACK = `#${'0'.repeat(6)}`;
const MODES: readonly SettingsColorMode[] = ['light', 'dark'];

interface ColorPairFieldProps {
  label: string;
  /** API color key, e.g. `primary` (errors arrive as `colors.light.primary`). */
  colorKey: string;
  light: string;
  dark: string;
  onChange: (mode: SettingsColorMode, value: string) => void;
  fieldError: (name: string) => string | undefined;
}

/** One row per color: label, then light and dark (picker + live swatch + full-width hex). Stacks when narrow. */
export const ColorPairField: React.FC<ColorPairFieldProps> = ({ label, colorKey, light, dark, onChange, fieldError }) => {
  const { t } = useTranslation('dashboard');
  const values: Record<SettingsColorMode, string> = { light, dark };
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-outline-variant/20 p-3 md:flex-row md:items-start md:justify-between">
      <span className="pt-2 text-sm font-semibold text-on-surface md:w-48 md:shrink-0">{label}</span>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {MODES.map((mode) => {
          const value = values[mode];
          const modeLabel = t(`settings.colors.${mode}`);
          const fullLabel = `${label} (${modeLabel})`;
          const pickerLabel = `${fullLabel} - ${t('settings.colors.picker')}`;
          const error = fieldError(`colors.${mode}.${colorKey}`);
          return (
            <div key={mode} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="w-10 shrink-0 text-xs font-medium text-on-surface-variant">{t(`settings.colors.short.${mode}`)}</span>
                <input
                  type="color"
                  aria-label={pickerLabel}
                  value={HEX.test(value) ? value : PICKER_FALLBACK}
                  onChange={(e) => onChange(mode, e.target.value.toUpperCase())}
                  className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-field-border dark:border-field-border bg-transparent p-1"
                />
                <span
                  aria-hidden="true"
                  data-testid={`swatch-${colorKey}-${mode}`}
                  className="h-10 w-10 shrink-0 rounded-xl border border-field-border dark:border-field-border"
                  style={{ backgroundColor: HEX.test(value) ? value : undefined }}
                />
                <input
                  type="text"
                  dir="ltr"
                  aria-label={fullLabel}
                  aria-invalid={error ? true : undefined}
                  value={value}
                  maxLength={7}
                  spellCheck={false}
                  onChange={(e) => onChange(mode, e.target.value)}
                  className="h-10 w-28 shrink-0 rounded-xl border border-field-border dark:border-field-border bg-input-surface dark:bg-input-surface px-3 font-mono text-sm text-on-surface focus:border-primary focus:outline-hidden focus:ring-4 focus:ring-primary/10"
                />
              </div>
              {error && <span role="alert" className="text-caption font-caption text-error">{error}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
};
