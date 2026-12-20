import React from 'react';
import { useTranslation } from 'react-i18next';
import { InvoiceLogo, InvoiceTotals, InvoiceWatermark, type InvoiceLayoutProps } from './InvoiceShared';

/** One narrow column (about 72 mm of content): each line is the name, then qty x price = total. */
export const InvoiceThermal: React.FC<InvoiceLayoutProps> = ({ order, brand, dir, money, plain, dateText }) => {
  const { t } = useTranslation('dashboard');
  const hasContact = brand.phones.length > 0 || brand.address !== null;

  return (
    <article className="invoice-sheet invoice-sheet--thermal" dir={dir} data-testid="invoice-thermal">
      {order.status.value === 'cancelled' && <InvoiceWatermark />}

      <header className="text-center">
        <InvoiceLogo brand={brand} className="mx-auto mb-1 h-10 w-10 object-contain" />
        <h1 className="text-base font-extrabold">{brand.name}</h1>
        {hasContact && (
          <div data-testid="invoice-contact">
            {brand.phones.length > 0 && <p dir="ltr">{brand.phones.join(' - ')}</p>}
            {brand.address && <p>{brand.address}</p>}
          </div>
        )}
      </header>
      <hr />

      <dl className="space-y-0.5">
        <div className="flex justify-between gap-2"><dt className="font-bold">{t('orders.invoice.number')}</dt><dd>{order.number}</dd></div>
        <div className="flex justify-between gap-2"><dt className="font-bold">{t('orders.invoice.date')}</dt><dd>{dateText}</dd></div>
        <div className="flex justify-between gap-2"><dt className="font-bold">{t('orders.invoice.status')}</dt><dd>{order.status.label}</dd></div>
      </dl>
      <hr />

      <section className="space-y-0.5">
        <p className="font-bold">{order.customer.name}</p>
        <p dir="ltr" className="text-start">{order.customer.phone}</p>
        <p>{order.address}</p>
        {order.notes && <p><span className="font-bold">{t('orders.invoice.notes')}: </span>{order.notes}</p>}
      </section>
      <hr />

      <ul className="space-y-1">
        {order.items.map((item) => (
          <li key={item.id}>
            <p className="font-bold">{item.name_display}</p>
            <p><bdi>{`${item.quantity} × ${plain(item.unit_price)} = ${plain(item.line_total)}`}</bdi></p>
          </li>
        ))}
      </ul>
      <hr />

      <InvoiceTotals order={order} money={money} />

      {brand.tagline && (
        <>
          <hr />
          <footer className="text-center" data-testid="invoice-footer">{brand.tagline}</footer>
        </>
      )}
    </article>
  );
};
