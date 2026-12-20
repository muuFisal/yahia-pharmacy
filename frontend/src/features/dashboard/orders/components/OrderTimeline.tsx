import React from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminOrder, OrderActor } from '../api/orders.types';
import { useOrderDateFormat } from '../lib/formatOrderDate';

type Step = 'created' | 'confirmed' | 'delivered' | 'cancelled';

interface Entry {
  step: Step;
  at: string;
  by: OrderActor | null;
}

function entriesOf(order: AdminOrder): Entry[] {
  const tl = order.timeline;
  const entries: Entry[] = [];
  if (tl.created_at) entries.push({ step: 'created', at: tl.created_at, by: order.created_by });
  if (tl.confirmed_at) entries.push({ step: 'confirmed', at: tl.confirmed_at, by: tl.confirmed_by });
  if (tl.delivered_at) entries.push({ step: 'delivered', at: tl.delivered_at, by: tl.delivered_by });
  if (tl.cancelled_at) entries.push({ step: 'cancelled', at: tl.cancelled_at, by: tl.cancelled_by });
  return entries;
}

/** Created / confirmed / delivered or cancelled, each with who and when (business timezone). */
export const OrderTimeline: React.FC<{ order: AdminOrder }> = ({ order }) => {
  const { t, i18n } = useTranslation('dashboard');
  const formatOrderDate = useOrderDateFormat();
  return (
    <ol className="flex flex-col gap-4 border-s-2 border-outline-variant/30 ps-4" aria-label={t('orders.timeline.title')}>
      {entriesOf(order).map((entry) => (
        <li key={entry.step} data-testid={`timeline-${entry.step}`} className="flex flex-col gap-0.5">
          <span className="font-semibold text-on-surface">{t(`orders.timeline.${entry.step}`)}</span>
          <span className="text-sm text-on-surface-variant">{formatOrderDate(entry.at, i18n.language)}</span>
          <span className="text-sm text-on-surface-variant">
            {entry.by ? t('orders.timeline.by', { name: entry.by.name }) : entry.step === 'created' && order.source === 'website' ? t('orders.timeline.byCustomer') : null}
          </span>
        </li>
      ))}
    </ol>
  );
};

export default OrderTimeline;
