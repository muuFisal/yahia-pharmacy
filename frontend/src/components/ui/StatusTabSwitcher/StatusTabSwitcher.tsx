import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../lib/cn';

export type RecordStatus = 'active' | 'trashed';

interface StatusTabSwitcherProps {
  value: RecordStatus;
  onChange: (value: RecordStatus) => void;
  trashedCount?: number;
}

const TABS: RecordStatus[] = ['active', 'trashed'];

export const StatusTabSwitcher: React.FC<StatusTabSwitcherProps> = ({ value, onChange, trashedCount }) => {
  const { t, i18n } = useTranslation('common');
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const rtl = i18n.dir() === 'rtl';

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    let next: number;
    if (e.key === forward) next = (index + 1) % TABS.length;
    else if (e.key === backward) next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    else return;
    e.preventDefault();
    onChange(TABS[next]);
    refs.current[next]?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label={t('ui.tabs.label')}
      className="inline-flex gap-1 p-1 rounded-2xl bg-surface-container-low border border-outline-variant/30"
    >
      {TABS.map((tab, index) => {
        const selected = tab === value;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            ref={(el) => {
              refs.current[index] = el;
            }}
            tabIndex={selected ? 0 : -1}
            onKeyDown={(e) => onKeyDown(e, index)}
            aria-selected={selected}
            onClick={() => onChange(tab)}
            className={cn(
              'px-4 py-2 rounded-xl text-sm font-semibold transition-colors',
              selected ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-surface-variant',
            )}
          >
            {t(`ui.tabs.${tab}`)}
            {tab === 'trashed' && trashedCount !== undefined && trashedCount > 0 && (
              <span className="ms-2 text-xs opacity-80">{trashedCount}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
export default StatusTabSwitcher;
