import React from 'react';
import type { LocaleInfo } from '@/hooks/useActiveLocales';

interface Props {
  locales: readonly LocaleInfo[];
  active: string;
  onChange: (code: string) => void;
  hasError: (locale: LocaleInfo) => boolean;
  label: string;
}

export const LocaleTabs: React.FC<Props> = ({ locales, active, onChange, hasError, label }) => (
  <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
    {locales.map((l) => (
      <button
        key={l.code}
        type="button"
        role="tab"
        aria-selected={l.code === active}
        onClick={() => onChange(l.code)}
        className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
          l.code === active ? 'border-primary bg-primary/10 text-primary' : 'border-outline-variant/30 text-on-surface-variant'
        } ${hasError(l) ? 'border-error text-error' : ''}`}
      >
        {l.nativeName}
      </button>
    ))}
  </div>
);

export default LocaleTabs;
