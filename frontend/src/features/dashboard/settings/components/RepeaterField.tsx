import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';

interface RepeaterFieldProps<T> {
  items: T[];
  onChange: (items: T[]) => void;
  maxItems: number;
  /** Renders one row's inputs; `update` replaces that row. */
  renderItem: (item: T, index: number, update: (next: T) => void) => React.ReactNode;
  newItem: () => T;
  /** Group label; rows are named "{label} {n}" for assistive technology. */
  label: string;
  error?: string;
}

/** Ordered list editor: add (disabled at the cap), remove behind a confirm, move up/down. */
export function RepeaterField<T>({ items, onChange, maxItems, renderItem, newItem, label, error }: RepeaterFieldProps<T>) {
  const { t } = useTranslation('dashboard');
  const [removing, setRemoving] = useState<number | null>(null);
  const atMax = items.length >= maxItems;
  const addLabel = `${t('settings.repeater.add')}: ${label}`;

  const move = (from: number, to: number) => {
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  };

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-3">
      <span className="font-label-md text-label-md text-on-surface-variant">{label}</span>
      {items.length === 0 && <p className="text-sm text-on-surface-variant">{t('settings.repeater.empty')}</p>}
      {items.map((item, index) => {
        const name = `${label} ${index + 1}`;
        const upLabel = `${t('settings.repeater.moveUp')}: ${name}`;
        const downLabel = `${t('settings.repeater.moveDown')}: ${name}`;
        const removeLabel = `${t('settings.repeater.remove')}: ${name}`;
        return (
          <div key={index} role="group" aria-label={name} className="flex items-start gap-2 rounded-2xl border border-outline-variant/20 p-4">
            <div className="min-w-0 flex-1">{renderItem(item, index, (next) => onChange(items.map((old, i) => (i === index ? next : old))))}</div>
            <div className="flex shrink-0 flex-col gap-1">
              <Button type="button" variant="outline" aria-label={upLabel}
                disabled={index === 0} onClick={() => move(index, index - 1)}>
                <span aria-hidden="true" className="material-symbols-outlined">arrow_upward</span>
              </Button>
              <Button type="button" variant="outline" aria-label={downLabel}
                disabled={index === items.length - 1} onClick={() => move(index, index + 1)}>
                <span aria-hidden="true" className="material-symbols-outlined">arrow_downward</span>
              </Button>
              <Button type="button" variant="outline" aria-label={removeLabel}
                onClick={() => setRemoving(index)}>
                <span aria-hidden="true" className="material-symbols-outlined">delete</span>
              </Button>
            </div>
          </div>
        );
      })}
      {items.length > 0 && <p className="text-xs text-on-surface-variant">{t('settings.repeater.blankDropped')}</p>}
      {error && <span role="alert" className="text-caption font-caption text-error">{error}</span>}
      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" disabled={atMax} aria-label={addLabel}
          onClick={() => onChange([...items, newItem()])}>
          {t('settings.repeater.add')}
        </Button>
        {atMax && <span className="text-xs text-on-surface-variant">{t('settings.repeater.max', { count: maxItems })}</span>}
      </div>
      <ConfirmModal
        isOpen={removing !== null}
        title={t('settings.repeater.removeTitle')}
        message={t('settings.repeater.removeMessage')}
        confirmText={t('settings.repeater.remove')}
        cancelText={t('settings.repeater.cancel')}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing !== null) onChange(items.filter((_, i) => i !== removing));
          setRemoving(null);
        }}
      />
    </div>
  );
}
