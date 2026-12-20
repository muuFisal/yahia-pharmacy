import React, { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button/Button'
import { Card } from '@/components/ui/Card/Card'
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon'
import { useSeo } from '@/lib/seo/useSeo'
import { formatMoney } from '@/lib/money/money'
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay'
import { clearLastOrder, loadLastOrder, parseLastOrder } from '../lib/lastOrder'
import { openWhatsAppNow } from '../lib/openWhatsApp'

/** `/cart/success`: reads the order placed in this tab session; a visit with nothing stored goes back to the cart. */
export const OrderSuccessPage: React.FC = () => {
  const { t } = useTranslation('cart')
  const { locale } = useCatalogDisplay()
  const location = useLocation()
  // Router state first (survives a failed sessionStorage write), then the stored copy.
  const [last] = useState(() => parseLastOrder(location.state) ?? loadLastOrder())
  useSeo({ path: '/cart/success', title: t('success.title'), noindex: true })

  if (!last) return <Navigate to="/cart" replace />

  const { order, waUrl } = last
  const money = (amount: string): string => formatMoney(amount, order.currency_label_display, locale)

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 md:py-14 flex flex-col gap-6">
      <div className="text-center flex flex-col items-center gap-3">
        <span className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-icon-2xl" aria-hidden="true">check_circle</span>
        </span>
        <h1 className="text-3xl font-black text-on-surface font-primary">{t('success.title')}</h1>
        <p className="text-sm text-on-surface-variant">{t('success.hint')}</p>
        <p className="text-sm text-on-surface-variant">
          {t('success.numberLabel')}
          <strong data-testid="order-number" className="block text-2xl font-black text-primary font-primary" dir="ltr">{order.number}</strong>
        </p>
      </div>

      <Card className="p-5 sm:p-6 flex flex-col gap-5">
        <section className="flex flex-col gap-1">
          <h2 className="text-sm font-black text-on-surface-variant">{t('success.customerHeading')}</h2>
          <p className="font-bold text-on-surface">{order.customer.name}</p>
          <p className="text-sm text-on-surface-variant" dir="ltr">{order.customer.phone}</p>
          <p className="text-sm text-on-surface-variant">{order.customer.address}</p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-black text-on-surface-variant">{t('success.itemsHeading')}</h2>
          <ul className="flex flex-col gap-2">
            {order.lines.map((line) => (
              <li key={line.product_id} className="flex items-start justify-between gap-3 text-sm">
                <span className="text-on-surface min-w-0">
                  <span>{line.name_display}</span>
                  <span className="text-on-surface-variant"> × {line.quantity}</span>
                </span>
                <span className="font-bold text-on-surface shrink-0">{money(line.line_total)}</span>
              </li>
            ))}
          </ul>
        </section>

        <dl className="border-t border-outline-variant/15 pt-4 flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">{t('success.subtotal')}</dt>
            <dd className="font-semibold text-on-surface">{money(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">{t('success.delivery')}</dt>
            <dd className="font-semibold text-on-surface">{money(order.delivery_fee)}</dd>
          </div>
          <div className="flex justify-between gap-3 text-base">
            <dt className="font-black text-on-surface">{t('success.total')}</dt>
            <dd className="font-black text-on-surface">{money(order.total)}</dd>
          </div>
        </dl>

        {order.lines.some((l) => l.requires_prescription) && (
          <p role="note" className="rounded-2xl border border-secondary/20 bg-secondary/10 p-3 text-xs text-on-surface-variant leading-relaxed">
            {t('success.prescriptionNotice')}
          </p>
        )}
      </Card>

      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        {waUrl ? (
          <Button type="button" onClick={() => openWhatsAppNow(waUrl)} className="gap-2">
            <WhatsAppIcon className="w-5 h-5" />
            <span>{t('success.openWhatsApp')}</span>
          </Button>
        ) : (
          <p className="text-sm text-on-surface-variant text-center">{t('success.noWhatsApp')}</p>
        )}
        <Link
          to="/products"
          onClick={clearLastOrder}
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-divider dark:border-divider text-on-surface font-bold hover:border-primary/45 transition-colors"
        >
          {t('page.continueShopping')}
        </Link>
      </div>
    </div>
  )
}

export default OrderSuccessPage
