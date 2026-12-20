import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import { useDebounce } from '@/hooks/useDebounce';
import { productsApi } from '@/features/dashboard/catalog/products/api/products.api';
import { NO_FILTERS, type Product } from '@/features/dashboard/catalog/products/api/products.types';
import { useOrderMoney } from '../lib/formatOrderMoney';

interface Props {
  onPick: (product: Product) => void;
  disabled?: boolean;
}

/** The outcome of the search for one term; a result for an older term counts as still loading. */
type PickerResult = { term: string; items: Product[] | null };

/** Debounced search over the admin products API: only active, in-stock products can be added to an order. */
export const ProductPicker: React.FC<Props> = ({ onPick, disabled = false }) => {
  const { t } = useTranslation('dashboard');
  const money = useOrderMoney();
  const [text, setText] = useState('');
  const term = useDebounce(text.trim());
  const [result, setResult] = useState<PickerResult>({ term: '', items: [] });
  const [attempt, setAttempt] = useState(0);
  // After a pick the list is hidden until the admin types again, so a fast second click cannot add the product twice.
  const [picked, setPicked] = useState(false);

  useEffect(() => {
    if (term === '') return;
    const controller = new AbortController();
    productsApi
      .list({ status: 'active', page: 1, filters: { ...NO_FILTERS, search: term, is_active: '1', in_stock: '1' } }, controller.signal)
      .then((found) => !controller.signal.aborted && setResult({ term, items: found.items }))
      .catch(() => !controller.signal.aborted && setResult({ term, items: null }));
    return () => controller.abort();
  }, [term, attempt]);

  const settled = term !== '' && result.term === term && !picked;
  const items = settled ? result.items : [];
  const isLoading = term !== '' && result.term !== term && !picked;
  const failed = settled && result.items === null;

  return (
    <div className="flex flex-col gap-2">
      <Input
        label={t('orders.picker.label')}
        placeholder={t('orders.picker.placeholder')}
        icon="search"
        value={text}
        disabled={disabled}
        onChange={(e) => {
          setText(e.target.value);
          setPicked(false);
        }}
      />
      {isLoading && <p className="text-sm text-on-surface-variant">{t('orders.picker.searching')}</p>}
      {failed && (
        <div role="alert" className="flex items-center gap-3 text-sm text-error">
          <span>{t('orders.picker.failed')}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => { setResult({ term: '', items: [] }); setAttempt((n) => n + 1); }}>{t('orders.picker.retry')}</Button>
        </div>
      )}
      {settled && !failed && items !== null && items.length === 0 && <p className="text-sm text-on-surface-variant">{t('orders.picker.empty')}</p>}
      {items !== null && items.length > 0 && (
        <ul className="flex max-h-64 flex-col overflow-y-auto rounded-2xl border border-outline-variant/30">
          {items.map((product) => (
            <li key={product.id} className="border-b border-outline-variant/20 last:border-b-0">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setPicked(true);
                  onPick(product);
                  setText('');
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-2 text-start hover:bg-surface-container-low"
              >
                <span className="font-semibold text-on-surface">{product.name}</span>
                <span className="text-sm text-on-surface-variant">{money(product.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ProductPicker;
