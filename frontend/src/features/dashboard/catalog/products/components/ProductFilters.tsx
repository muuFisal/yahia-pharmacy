import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Select } from '@/components/ui/Select/Select';
import type { ProductFilters as Filters } from '../api/products.types';
import type { SelectOption } from '../lib/useProductOptions';

interface Props {
  searchText: string;
  onSearchText: (value: string) => void;
  filters: Filters;
  onChange: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  categoryOptions: SelectOption[];
  categoriesTruncated?: boolean;
  categoriesError?: boolean;
}

export const ProductFilters: React.FC<Props> = ({ searchText, onSearchText, filters, onChange, categoryOptions, categoriesTruncated, categoriesError }) => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="sm:col-span-2 lg:col-span-1">
        <Input type="search" aria-label={t('catalog.products.searchLabel')} placeholder={t('catalog.products.search')} value={searchText} onChange={(e) => onSearchText(e.target.value)} />
      </div>
      <Select
        name="category_id"
        aria-label={t('catalog.products.filters.category')}
        value={filters.category_id}
        options={[{ value: '', label: t('catalog.products.filters.allCategories') }, ...categoryOptions]}
        onChange={(e) => onChange('category_id', e.target.value)}
      />
      {categoriesError && <p role="alert" className="text-xs text-error sm:col-span-2 lg:col-span-5">{t('catalog.products.filters.categoriesError')}</p>}
      {categoriesTruncated && <p role="status" className="text-xs text-on-surface-variant sm:col-span-2 lg:col-span-5">{t('catalog.products.filters.categoriesTruncated')}</p>}
      <Select
        name="is_active"
        aria-label={t('catalog.products.filters.active')}
        value={filters.is_active}
        options={[
          { value: '', label: `${t('catalog.products.filters.any')} (${t('catalog.products.filters.activeShort')})` },
          { value: '1', label: t('catalog.products.active') },
          { value: '0', label: t('catalog.products.inactive') },
        ]}
        onChange={(e) => onChange('is_active', e.target.value as Filters['is_active'])}
      />
      <Select
        name="in_stock"
        aria-label={t('catalog.products.filters.stock')}
        value={filters.in_stock}
        options={[
          { value: '', label: `${t('catalog.products.filters.any')} (${t('catalog.products.filters.stockShort')})` },
          { value: '1', label: t('catalog.products.inStock') },
          { value: '0', label: t('catalog.products.outOfStock') },
        ]}
        onChange={(e) => onChange('in_stock', e.target.value as Filters['in_stock'])}
      />
      <Select
        name="offers"
        aria-label={t('catalog.products.filters.offers')}
        value={filters.offers}
        options={[
          { value: '', label: `${t('catalog.products.filters.any')} (${t('catalog.products.filters.offersShort')})` },
          { value: '1', label: t('catalog.products.filters.onlyOffers') },
        ]}
        onChange={(e) => onChange('offers', e.target.value as Filters['offers'])}
      />
    </div>
  );
};

export default ProductFilters;
