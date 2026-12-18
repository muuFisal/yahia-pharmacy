import React from 'react';
import { Input } from '@/components/ui/Input/Input';
import type { LocaleInfo } from '@/hooks/useActiveLocales';
import type { TranslationMap } from '../api/settings.types';

interface TranslatableFieldProps {
  label: string;
  /** API field name, used to look up `name.{locale}` validation errors. */
  name: string;
  value: TranslationMap;
  onChange: (value: TranslationMap) => void;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
  textarea?: boolean;
  required?: boolean;
  hint?: string;
  maxLength?: number;
}

/** One input per active locale (codes come from the backend languages, never hardcoded). */
export const TranslatableField: React.FC<TranslatableFieldProps> = ({
  label, name, value, onChange, locales, fieldError, textarea = false, required = false, hint, maxLength,
}) => (
  <div className="flex flex-col gap-3">
    {locales.map((locale) => (
      <Input
        key={locale.code}
        label={`${label} (${locale.nativeName})`}
        dir={locale.direction}
        value={value[locale.code] ?? ''}
        onChange={(e) => onChange({ ...value, [locale.code]: e.target.value })}
        error={fieldError(`${name}.${locale.code}`) ?? (locale.isDefault ? fieldError(name) : undefined)}
        textarea={textarea}
        rows={textarea ? 3 : undefined}
        required={required && locale.isDefault}
        maxLength={maxLength}
      />
    ))}
    {hint && <p className="text-xs text-on-surface-variant">{hint}</p>}
  </div>
);
