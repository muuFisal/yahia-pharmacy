import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import { cn } from '@/lib/cn';
import { ICON_PATTERN, PHARMACY_ICONS } from './iconField.constants';

interface IconFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Server-side validation message for this field. */
  error?: string;
}

/** Icon name input with a live Material Symbols preview and a curated picker. */
export const IconField: React.FC<IconFieldProps> = ({ label, value, onChange, error }) => {
  const { t } = useTranslation('dashboard');
  const [picking, setPicking] = useState(false);
  const trimmed = value.trim();
  const invalid = trimmed !== '' && !ICON_PATTERN.test(trimmed);
  const message = invalid ? t('settings.icon.invalid') : error;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Input label={label} dir="ltr" value={value} error={message} onChange={(e) => onChange(e.target.value)} />
        </div>
        <span
          data-testid="icon-preview"
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-outline-variant/30 bg-surface-container-low text-primary"
        >
          {trimmed !== '' && !invalid && <span className="material-symbols-outlined">{trimmed}</span>}
        </span>
        <Button type="button" variant="outline" aria-expanded={picking} onClick={() => setPicking((open) => !open)}>
          {t('settings.icon.choose')}
        </Button>
      </div>
      {picking && (
        <div role="group" aria-label={t('settings.icon.picker')} className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {PHARMACY_ICONS.map((name) => (
            <button
              key={name}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={trimmed === name}
              onClick={() => {
                onChange(name);
                setPicking(false);
              }}
              className={cn(
                'flex h-10 items-center justify-center rounded-xl border transition-colors',
                trimmed === name ? 'border-primary bg-primary/10 text-primary' : 'border-outline-variant/30 text-on-surface-variant hover:bg-surface-variant',
              )}
            >
              <span aria-hidden="true" className="material-symbols-outlined">{name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
