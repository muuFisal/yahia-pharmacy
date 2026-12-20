import React from 'react';
import { useTranslation } from 'react-i18next';
import { InvoiceLogo, InvoiceTotals, InvoiceWatermark, type InvoiceLayoutProps } from './InvoiceShared';

export const InvoiceA5: React.FC<InvoiceLayoutProps> = ({ order, brand, dir, money, dateText }) => {
  const { t } = useTranslation('dashboard');
  const hasContact = brand.phones.length > 0 || brand.address !== null;

  return (
    <article className="invoice-sheet invoice-sheet--a5" dir={dir} data-testid="invoice-a5">
      {order.status.value === 'cancelled' && <InvoiceWatermark />}

      <header className="flex items-start justify-between gap-4 border-b border-solid pb-3">
        <div className="flex items-center gap-3">
          <InvoiceLogo brand={brand} className="h-14 w-14 object-contain" />
          <div>
            <h1 className="text-xl font-extrabold">{brand.name}</h1>
            {hasContact && (
              <div className="text-xs" data-testid="invoice-contact">
                {brand.phones.length > 0 && <p dir="ltr" className="text-start">{brand.phones.join(' - ')}</p>}
                {brand.address && <p>{brand.address}</p>}
              </div>
            )}
          </div>
        </div>
        <dl className="space-y-0.5 text-xs">
          <div className="flex gap-1"><dt className="font-bold">{t('orders.invoice.number')}:</dt><dd>{order.number}</dd></div>
          <div className="flex gap-1"><dt className="font-bold">{t('orders.invoice.date')}:</dt><dd>{dateText}</dd></div>
          <div className="flex gap-1"><dt className="font-bold">{t('orders.invoice.status')}:</dt><dd>{order.status.label}</dd></div>
        </dl>
      </header>

      <section className="my-3 space-y-0.5 text-sm">
        <h2 className="font-bold">{t('orders.invoice.customer')}</h2>
        <p>{order.customer.name}</p>
        <p dir="ltr" className="text-start">{order.customer.phone}</p>
        <p>{order.address}</p>
        {order.notes && (
          <p className="pt-1"><span className="font-bold">{t('orders.invoice.notes')}: </span><span>{order.notes}</span></p>
        )}
      </section>

      <table>
        <thead>
          <tr>
            <th className="text-start">{t('orders.invoice.item')}</th>
            <th className="text-center">{t('orders.invoice.quantity')}</th>
            <th className="text-end">{t('orders.invoice.unitPrice')}</th>
            <th className="text-end">{t('orders.invoice.lineTotal')}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td className="text-start">{item.name_display}</td>
              <td className="text-center">{item.quantity}</td>
              <td className="text-end"><bdi>{money(item.unit_price)}</bdi></td>
              <td className="text-end"><bdi>{money(item.line_total)}</bdi></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ms-auto mt-3 w-3/5 text-sm">
        <InvoiceTotals order={order} money={money} />
      </div>

      {brand.tagline && (
        <footer className="mt-6 border-t border-dashed pt-2 text-center text-xs" data-testid="invoice-footer">
          {brand.tagline}
        </footer>
      )}
    </article>
  );
};
