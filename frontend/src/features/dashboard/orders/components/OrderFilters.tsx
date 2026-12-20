import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Select } from '@/components/ui/Select/Select';
import { ORDER_SOURCES, type OrderFilters as Filters } from '../api/orders.types';

type FilterKey = 'source' | 'date_from' | 'date_to';

interface Props {
  searchText: string;
  onSearchText: (value: string) => void;
  filters: Filters;
  onChange: <K extends FilterKey>(key: K, value: Filters[K]) => void;
}

export const OrderFilters: React.FC<Props> = ({ searchText, onSearchText, filters, onChange }) => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Input type="search" aria-label={t('orders.searchLabel')} placeholder={t('orders.search')} value={searchText} onChange={(e) => onSearchText(e.target.value)} />
      <Select
        name="source"
        aria-label={t('orders.filters.source')}
        value={filters.source}
        options={[{ value: '', label: t('orders.filters.allSources') }, ...ORDER_SOURCES.map((s) => ({ value: s, label: t(`orders.sources.${s}`) }))]}
        onChange={(e) => onChange('source', e.target.value as Filters['source'])}
      />
      <Input type="date" name="date_from" aria-label={t('orders.filters.dateFrom')} title={t('orders.filters.dateFrom')} value={filters.date_from} max={filters.date_to || undefined} onChange={(e) => onChange('date_from', e.target.value)} />
      <Input type="date" name="date_to" aria-label={t('orders.filters.dateTo')} title={t('orders.filters.dateTo')} value={filters.date_to} min={filters.date_from || undefined} onChange={(e) => onChange('date_to', e.target.value)} />
    </div>
  );
};

export default OrderFilters;
