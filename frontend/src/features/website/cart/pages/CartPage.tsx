import React, { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button/Button'
import { Card } from '@/components/ui/Card/Card'
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon'
import { useBranding } from '@/hooks/useBranding'
import { useSeo } from '@/lib/seo/useSeo'
import { buildWhatsAppUrl } from '@/lib/whatsapp'
import { formatCents, parseCents } from '@/lib/money/cents'
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay'
import { OrderRejectedError, ordersApi } from '../api/orders.api'
import type { CustomerDetails, OrderRejection, PlaceOrderBody, PlacedOrder } from '../api/orders.types'
import { CartDiffNotice } from '../components/CartDiffNotice'
import { CartLineRow } from '../components/CartLineRow'
import { CheckoutForm } from '../components/CheckoutForm'
import { OrdersDisabledNotice } from '../components/OrdersDisabledNotice'
import { UnrecordedFallback } from '../components/UnrecordedFallback'
import { useCartRefresh } from '../hooks/useCartRefresh'
import { useOrdersPhone } from '../hooks/useOrdersPhone'
import { normalizePhone } from '@/lib/egyptPhone'
import { validateCheckout, type CheckoutField } from '@/lib/orders/customerValidation'
import { newIdempotencyKey } from '@/lib/idempotency'
import { saveLastOrder } from '../lib/lastOrder'
import { closeWindow, navigateWhatsApp, openWhatsAppNow, prepareWindow } from '../lib/openWhatsApp'
import { buildRegisteredOrderMessage, buildUnrecordedOrderMessage } from '../lib/orderMessages'
import { useCart } from '../state/useCart'

const EMPTY_FORM: CustomerDetails = { name: '', phone: '', address: '', notes: '' }
const FIELDS: CheckoutField[] = ['name', 'phone', 'address', 'notes']

/** What identifies "the same order": same lines, quantities and expectations, same customer details. */
const fingerprint = (lines: { productId: number; quantity: number; expectedUnitPrice: string }[], form: CustomerDetails): string =>
  JSON.stringify([lines.map((l) => [l.productId, l.quantity, l.expectedUnitPrice]), form.name.trim(), normalizePhone(form.phone), form.address.trim(), form.notes.trim()])

export const CartPage: React.FC = () => {
  const { t } = useTranslation('cart')
  const navigate = useNavigate()
  const { settings, brandName } = useBranding()
  const resolvePhone = useOrdersPhone()
  const { lines, setQuantity, remove, clear, applyServerDiff, acceptCurrentPrices, removeUnavailable, estimatedSubtotal } = useCart()
  const { money, ordersEnabled, ordersUnavailable, locale, currency } = useCatalogDisplay()
  const { refreshing } = useCartRefresh(true)
  useSeo({ path: '/cart', title: t('page.heading'), noindex: true })

  const [form, setForm] = useState<CustomerDetails>(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<CheckoutField, string>>>({})
  const [submitting, setSubmitting] = useState(false)
  const [unrecorded, setUnrecorded] = useState(false)
  const [missingPhone, setMissingPhone] = useState(false)
  const [serverMessage, setServerMessage] = useState<string | null>(null)
  const [serverDisabled, setServerDisabled] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const attempt = useRef<{ key: string; print: string } | null>(null)

  const hasPriceChange = lines.some((l) => l.status === 'price_changed')
  const hasUnavailable = lines.some((l) => l.status === 'unavailable')
  const needsPrescription = lines.some((l) => l.requiresPrescription)
  const hasOrdersPhone = resolvePhone() !== null
  const disabledMessage =
    serverDisabled ??
    (ordersUnavailable
      ? t('ordersUnavailable')
      : !ordersEnabled
        ? settings?.ordersDisabledMessage ?? t('ordersDisabled')
        : !hasOrdersPhone
          ? t('noOrdersPhone')
          : null)
  const canSubmit = disabledMessage === null && !hasPriceChange && !hasUnavailable && !refreshing && !submitting && lines.length > 0

  const minimumCents = useMemo(() => {
    const raw = settings?.minOrderAmount
    return raw !== undefined && raw > 0 ? parseCents(String(raw)) : null
  }, [settings?.minOrderAmount])

  const onFieldChange = (field: CheckoutField, value: string): void => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  const applyRejection = (rejection: OrderRejection): void => {
    switch (rejection.kind) {
      case 'price-changed':
        applyServerDiff(
          { priceChanged: rejection.lines.map((l) => ({ productId: l.productId, unitPrice: l.unitPrice })), unavailable: [] },
          rejection.lines.map((l) => l.productId),
        )
        break
      case 'unavailable':
        applyServerDiff(
          { priceChanged: [], unavailable: rejection.lines.map((l) => ({ productId: l.productId, reason: l.reason })) },
          rejection.lines.map((l) => l.productId),
        )
        break
      case 'orders-disabled':
        setServerDisabled(rejection.message)
        break
      case 'below-minimum':
        setServerMessage(rejection.message)
        break
      case 'validation': {
        const mapped: Partial<Record<CheckoutField, string>> = {}
        for (const field of FIELDS) {
          const message = rejection.fields[field]?.[0]
          if (message) mapped[field] = message
        }
        setFieldErrors(mapped)
        if (Object.keys(mapped).length === 0) setServerMessage(rejection.message)
        break
      }
      case 'unrecorded-eligible':
        // A 409 means this key is burned for a different body: the next attempt must use a fresh one.
        if (rejection.conflict) attempt.current = null
        setUnrecorded(true)
        break
    }
  }

  /** Runs inside the click handler: everything before `place` is synchronous so the popup keeps its user gesture (iOS). */
  const submit = (): void => {
    if (submittingRef.current || !canSubmit) return
    setServerMessage(null)
    setMissingPhone(false)

    const errors = validateCheckout(form)
    if (Object.keys(errors).length > 0) {
      const translated: Partial<Record<CheckoutField, string>> = {}
      for (const [field, key] of Object.entries(errors) as [CheckoutField, string][]) translated[field] = t(`form.errors.${key}`)
      setFieldErrors(translated)
      return
    }
    setFieldErrors({})

    const subtotalCents = parseCents(estimatedSubtotal) ?? 0
    if (minimumCents !== null && subtotalCents < minimumCents) {
      setServerMessage(t('minimum', { minimum: money(formatCents(minimumCents)), subtotal: money(estimatedSubtotal) }))
      return
    }

    const win = prepareWindow()
    submittingRef.current = true
    setSubmitting(true)
    setUnrecorded(false)

    const print = fingerprint(lines, form)
    if (attempt.current?.print !== print) attempt.current = { key: newIdempotencyKey(), print }

    const body: PlaceOrderBody = {
      name: form.name.trim(),
      phone: normalizePhone(form.phone),
      address: form.address.trim(),
      items: lines.map((l) => ({ product_id: l.productId, quantity: l.quantity, expected_unit_price: l.expectedUnitPrice })),
    }
    if (form.notes.trim()) body.notes = form.notes.trim()

    const onSuccess = (order: PlacedOrder): void => {
      // The order exists on the server: nothing below may ever route the visitor to the "not recorded" fallback.
      let waUrl: string | null
      try {
        const phone = resolvePhone(order.orders_whatsapp_phone)
        waUrl = phone ? buildWhatsAppUrl(phone, buildRegisteredOrderMessage(t, order, locale, { brand: brandName, messaging: settings?.messaging })) : null
      } catch {
        waUrl = null
      }
      // Persist first: if the same-tab fallback unloads this page, the success page can still render.
      saveLastOrder({ order, waUrl })
      attempt.current = null
      try {
        clear()
      } catch {
        // A failing cart write must not hide the confirmed order.
      }
      navigate('/cart/success', { replace: true, state: { order, waUrl } })
      try {
        if (waUrl) navigateWhatsApp(win, waUrl)
        else closeWindow(win)
      } catch {
        closeWindow(win)
      }
    }

    const onFailure = (error: unknown): void => {
      closeWindow(win)
      applyRejection(error instanceof OrderRejectedError ? error.rejection : { kind: 'unrecorded-eligible' })
    }

    void ordersApi
      .place(body, attempt.current.key)
      .then(onSuccess, onFailure)
      .finally(() => {
        submittingRef.current = false
        setSubmitting(false)
      })
      .catch(() => undefined)
  }

  const sendAnyway = (): void => {
    const phone = resolvePhone()
    if (!phone) {
      setMissingPhone(true)
      return
    }
    setMissingPhone(false)
    const text = buildUnrecordedOrderMessage(t, lines, form, currency, locale, { brand: brandName, messaging: settings?.messaging })
    openWhatsAppNow(buildWhatsAppUrl(phone, text))
  }

  if (lines.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 flex flex-col items-center gap-3 text-center">
        <span className="material-symbols-outlined text-icon-2xl text-on-surface-variant/60" aria-hidden="true">shopping_cart</span>
        <h1 className="text-2xl font-black text-on-surface font-primary">{t('empty')}</h1>
        <p className="text-sm text-on-surface-variant">{t('emptyHint')}</p>
        <Link to="/products" className="mt-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary-container hover:text-on-primary-container transition-colors">
          {t('browse')}
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 md:py-12">
      <h1 className="text-3xl font-black text-on-surface font-primary mb-6">{t('page.heading')}</h1>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] items-start">
        <section aria-labelledby="cart-items-heading" className="flex flex-col gap-4 min-w-0">
          <h2 id="cart-items-heading" className="text-lg font-black text-on-surface font-primary">{t('page.itemsHeading')}</h2>
          {refreshing && <p role="status" className="text-xs text-on-surface-variant">{t('refreshing')}</p>}
          <CartDiffNotice
            hasPriceChange={hasPriceChange}
            hasUnavailable={hasUnavailable}
            onAcceptPrices={acceptCurrentPrices}
            onRemoveUnavailable={removeUnavailable}
          />
          <ul className="flex flex-col gap-3">
            {lines.map((line) => (
              <CartLineRow key={line.productId} line={line} money={money} onQuantityChange={setQuantity} onRemove={remove} />
            ))}
          </ul>
          {needsPrescription && (
            <div data-testid="cart-rx-notice" role="note" className="rounded-2xl border border-secondary/20 bg-secondary/10 p-3">
              <p className="text-xs text-on-surface-variant leading-relaxed">{t('prescriptionNotice')}</p>
            </div>
          )}
        </section>

        <Card className="p-5 sm:p-6 lg:sticky lg:top-24">
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
            className="flex flex-col gap-5"
          >
            <h2 className="text-lg font-black text-on-surface font-primary">{t('page.detailsHeading')}</h2>

            {disabledMessage !== null && <OrdersDisabledNotice message={disabledMessage} />}
            {unrecorded && (
              <UnrecordedFallback onRetry={submit} onSendAnyway={sendAnyway} retrying={submitting} missingPhone={missingPhone} />
            )}

            <CheckoutForm values={form} errors={fieldErrors} onChange={onFieldChange} disabled={submitting} />

            <div className="border-t border-outline-variant/15 pt-4 flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-on-surface-variant">{t('estimatedSubtotal')}</span>
                <span data-testid="cart-subtotal" className="text-xl font-black text-on-surface font-primary">{money(estimatedSubtotal)}</span>
              </div>
              {settings?.deliveryNote && (
                <p className="text-xs text-on-surface-variant leading-relaxed">{settings.deliveryNote}</p>
              )}
            </div>

            {serverMessage && <p role="alert" className="text-sm font-semibold text-error">{serverMessage}</p>}
            {(hasPriceChange || hasUnavailable) && <p className="text-xs font-semibold text-warning-accent">{t('diff.reviewFirst')}</p>}

            <Button type="submit" size="lg" disabled={!canSubmit} isLoading={submitting} className="w-full gap-2">
              {!submitting && <WhatsAppIcon className="w-5 h-5" />}
              <span>{submitting ? t('submitting') : t('submit')}</span>
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}

export default CartPage
