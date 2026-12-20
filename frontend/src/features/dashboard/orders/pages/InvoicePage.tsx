import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Skeleton } from '@/components/ui/Skeleton/Skeleton';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { useBranding } from '@/hooks/useBranding';
import { toApiError, type ApiError } from '@/lib/api/errors';
import { ordersApi } from '../api/orders.api';
import type { AdminOrder } from '../api/orders.types';
import { InvoiceA5 } from '../components/InvoiceA5';
import { InvoiceThermal } from '../components/InvoiceThermal';
import type { InvoiceBrand } from '../components/InvoiceShared';
import { useOrderDateFormat } from '../lib/formatOrderDate';
import { formatOrderMoney } from '../lib/formatOrderMoney';
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay';
import '../invoice.css';

type InvoiceSize = 'a5' | 'thermal';

export const INVOICE_SIZE_KEY = 'invoice_size_v1';
const SIZES: InvoiceSize[] = ['a5', 'thermal'];
const PAGE_RULES: Record<InvoiceSize, string> = {
  a5: '@page{size:A5;margin:10mm}',
  // Two lengths: a single one would be an 80x80mm square, and `80mm auto` is invalid CSS (Chromium drops it).
  // Long receipts paginate at 297mm.
  thermal: '@page{size:80mm 297mm;margin:3mm}',
};

const readSize = (): InvoiceSize => {
  try {
    const stored = localStorage.getItem(INVOICE_SIZE_KEY);
    return stored === 'thermal' ? 'thermal' : 'a5';
  } catch {
    return 'a5';
  }
};

const clean = (value: string | undefined | null): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export const InvoicePage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const formatOrderDate = useOrderDateFormat();
  const { id } = useParams();
  const orderId = Number(id);
  const { brandName, settings } = useBranding();
  const { locale, currency } = useCatalogDisplay();

  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);
  const [size, setSize] = useState<InvoiceSize>(readSize);

  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    let alive = true;
    ordersApi
      .get(orderId)
      .then((loaded) => {
        if (!alive) return;
        setOrder(loaded);
        setLoadError(null);
      })
      .catch((e: unknown) => alive && setLoadError(toApiError(e)));
    return () => {
      alive = false;
    };
  }, [orderId, tick]);

  // While mounted: a class on <html> for the sheet styles, and one unscoped @page rule for the paper size.
  // The rule is a constructable stylesheet adopted by the document, not a runtime <style> element: the CSP
  // (style-src 'self' + a per-request nonce) blocks an injected <style>, but adopted sheets are CSSOM, not markup.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add(`invoice-${size}`);
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(PAGE_RULES[size]);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return () => {
      root.classList.remove(`invoice-${size}`);
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((adopted) => adopted !== sheet);
    };
  }, [size]);

  const chooseSize = (next: InvoiceSize): void => {
    setSize(next);
    try {
      localStorage.setItem(INVOICE_SIZE_KEY, next);
    } catch {
      // Private mode: the choice just is not remembered.
    }
  };

  const brand = useMemo<InvoiceBrand>(() => {
    const phones = (settings?.contactPhones ?? (settings?.contactPhone ? [settings.contactPhone] : []))
      .map((phone) => phone.trim())
      .filter(Boolean);
    return {
      name: brandName,
      logo: clean(settings?.logo),
      tagline: clean(settings?.tagline),
      phones,
      address: clean(settings?.address),
    };
  }, [brandName, settings]);

  if (loadError && !order) {
    return (
      <div className="invoice-root p-6">
        <ListFeedback
          error={loadError}
          forbiddenMessage={t('orders.details.forbidden')}
          failedMessage={loadError.status === 404 ? t('orders.details.notFound') : t('orders.details.loadFailed')}
          onRetry={() => setTick((n) => n + 1)}
        />
      </div>
    );
  }
  if (!order) {
    return (
      <div className="invoice-root p-6">
        <Skeleton lines={8} />
      </div>
    );
  }

  const layoutProps = {
    order,
    brand,
    dir,
    money: (amount: string) => formatOrderMoney(amount, currency, locale),
    plain: (amount: string) => formatOrderMoney(amount, '', locale),
    dateText: order.created_at ? formatOrderDate(order.created_at, locale) : '-',
  } as const;

  return (
    <div className="invoice-root min-h-screen bg-dashboard-canvas dark:bg-dashboard-canvas p-4">
      <div
        data-testid="invoice-controls"
        className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 print:hidden"
      >
        <Link
          to={`/admin/dashboard/orders/${order.id}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          {t('orders.invoice.back')}
        </Link>
        <div className="flex items-center gap-2">
          <div role="group" aria-label={t('orders.invoice.sizeLabel')} className="inline-flex overflow-hidden rounded-xl border border-outline-variant/30">
            {SIZES.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={size === option}
                onClick={() => chooseSize(option)}
                className={`px-4 py-2 text-sm font-semibold ${size === option ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface hover:bg-surface-container-low'}`}
              >
                {t(`orders.invoice.size.${option}`)}
              </button>
            ))}
          </div>
          <Button onClick={() => window.print()}>{t('orders.invoice.print')}</Button>
        </div>
      </div>

      {size === 'thermal' ? <InvoiceThermal {...layoutProps} /> : <InvoiceA5 {...layoutProps} />}
    </div>
  );
};

export default InvoicePage;
