import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { ReorderButtons } from '@/features/dashboard/components/ReorderButtons';
import type { HomeSectionKey } from '../../api/home.schema';

interface SectionOrderCardProps {
  order: HomeSectionKey[];
  onChange: (order: HomeSectionKey[]) => void;
  disabled: boolean;
  /** Every 422 message on `sections_order` and its items (key-level first, deduplicated). */
  errors: string[];
}

/** The storefront home page order: every known section once, moved with up/down buttons. */
export const SectionOrderCard: React.FC<SectionOrderCardProps> = ({ order, onChange, disabled, errors }) => {
  const { t } = useTranslation('dashboard');
  const move = (index: number, offset: -1 | 1) => {
    const next = [...order];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  };

  return (
    <FormSection title={t('settings.home.order.title')} description={t('settings.home.order.description')}>
      <ol className="flex flex-col gap-2">
        {order.map((key, index) => (
          <li key={key} className="flex items-center gap-3 rounded-2xl border border-outline-variant/20 px-4 py-2">
            <span className="w-6 text-center text-sm font-semibold text-on-surface-variant">{index + 1}</span>
            <span className="min-w-0 flex-1 text-sm font-semibold text-on-surface">{t(`settings.home.sections.${key}.title`)}</span>
            <ReorderButtons index={index} count={order.length} disabled={disabled} onMove={move} />
          </li>
        ))}
      </ol>
      {errors.map((message) => (
        <span key={message} role="alert" className="text-caption font-caption text-error">{message}</span>
      ))}
    </FormSection>
  );
};
