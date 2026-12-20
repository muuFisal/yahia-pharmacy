import React, { useId } from 'react';
import type { LocaleInfo } from '@/hooks/useActiveLocales';

interface Props {
  locales: readonly LocaleInfo[];
  active: string;
  onChange: (code: string) => void;
  hasError: (locale: LocaleInfo) => boolean;
  label: string;
  /** The fields of the active locale: rendered in a `tabpanel` the tabs point at (`aria-controls`). */
  children?: React.ReactNode;
  panelClassName?: string;
}

/** Locale switcher for translatable fields: a WAI-ARIA tablist whose single panel holds the active locale's fields. */
export const LocaleTabs: React.FC<Props> = ({ locales, active, onChange, hasError, label, children, panelClassName = 'flex flex-col gap-4' }) => {
  const baseId = useId();
  const tabId = (code: string): string => `${baseId}-tab-${code}`;
  const panelId = `${baseId}-panel`;
  return (
    <>
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
        {locales.map((l) => (
          <button
            key={l.code}
            id={tabId(l.code)}
            type="button"
            role="tab"
            aria-selected={l.code === active}
            aria-controls={children === undefined ? undefined : panelId}
            onClick={() => onChange(l.code)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
              l.code === active ? 'border-primary bg-primary/10 text-primary' : 'border-outline-variant/30 text-on-surface-variant'
            } ${hasError(l) ? 'border-error text-error' : ''}`}
          >
            {l.nativeName}
          </button>
        ))}
      </div>
      {children !== undefined && (
        <div role="tabpanel" id={panelId} aria-labelledby={tabId(active)} className={panelClassName}>
          {children}
        </div>
      )}
    </>
  );
};

export default LocaleTabs;
