import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useUnsavedChangesGuard } from '@/app/leaveGuardContext';
import { Button } from '@/components/ui/Button/Button';
import { Card } from '@/components/ui/Card/Card';
import { Input } from '@/components/ui/Input/Input';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton/Skeleton';
import { FormSection } from '@/components/shared/FormPageShell';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { PERMISSIONS } from '@/config/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { toApiError, type ApiError } from '@/lib/api/errors';
import { OrderRequestError, ordersApi } from '../api/orders.api';
import type { AdminOrder } from '../api/orders.types';
import { DiscountFields } from '../components/DiscountFields';
import { OrderActions, type TransitionAction } from '../components/OrderActions';
import { OrderItemsEditor } from '../components/OrderItemsEditor';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { OrderTimeline } from '../components/OrderTimeline';
import { OrderTotalsPanel } from '../components/OrderTotalsPanel';
import { useOrderDateFormat } from '../lib/formatOrderDate';
import { useOrderMoney } from '../lib/formatOrderMoney';
import { formFromOrder, toUpdateBody, validateEditForm, type FormErrors, type OrderEditForm } from '../lib/orderForm';
import { describeOrderError, SHOWN_FIELDS, serverFieldMessages } from '../lib/orderErrors';
import { totalsPreview } from '../lib/totalsPreview';

const WHATSAPP_URL = /^https:\/\/wa\.me\/\d+$/;

type FieldMessages = ReturnType<typeof serverFieldMessages>;

export const OrderDetailsPage: React.FC = () => {
  const { t, i18n } = useTranslation('dashboard');
  const formatOrderDate = useOrderDateFormat();
  const { id } = useParams();
  const orderId = Number(id);
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const money = useOrderMoney();

  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);
  const [form, setForm] = useState<OrderEditForm | null>(null);
  const [fieldMessages, setFieldMessages] = useState<FieldMessages>({});
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [unavailableIds, setUnavailableIds] = useState<number[]>([]);

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    ordersApi
      .get(orderId)
      .then((loaded) => {
        if (!alive) return;
        setOrder(loaded);
        setForm(formFromOrder(loaded));
        setLoadError(null);
      })
      .catch((e: unknown) => alive && setLoadError(toApiError(e)));
    return () => {
      alive = false;
    };
  }, [orderId, tick]);

  const baseline = useMemo(() => (order ? JSON.stringify(formFromOrder(order)) : ''), [order]);
  const isDirty = form !== null && JSON.stringify(form) !== baseline;
  // Same guard as every useFormPage form: beforeunload + the dashboard leave guard while the edits are unsaved.
  const { release } = useUnsavedChangesGuard(isDirty);
  const preview = useMemo(
    () => (form ? totalsPreview(form.lines, form.discountType, form.discountValue, form.deliveryFee) : null),
    [form],
  );

  if (loadError && !order) {
    return (
      <ListFeedback
        error={loadError}
        forbiddenMessage={t('orders.details.forbidden')}
        failedMessage={loadError.status === 404 ? t('orders.details.notFound') : t('orders.details.loadFailed')}
        onRetry={reload}
      />
    );
  }
  if (!order || !form || !preview) return <Card className="p-6"><Skeleton lines={6} /></Card>;

  const editable = order.status.value === 'new' && hasPermission(PERMISSIONS.ORDERS.UPDATE);
  const patch = (changes: Partial<OrderEditForm>): void => setForm((current) => (current ? { ...current, ...changes } : current));

  const save = async (): Promise<void> => {
    const clientErrors: FormErrors = validateEditForm(form);
    if (Object.keys(clientErrors).length > 0) {
      setAlertMessage(null);
      setFieldMessages(Object.fromEntries(Object.entries(clientErrors).map(([field, key]) => [field, t(`orders.form.errors.${key}`)])));
      return;
    }
    setFieldMessages({});
    setAlertMessage(null);
    setSaving(true);
    try {
      const saved = await ordersApi.update(order.id, toUpdateBody(form));
      release(); // saved: step aside now, before the re-baselined form renders
      setOrder(saved);
      setForm(formFromOrder(saved));
      setUnavailableIds([]);
      showToast(t('orders.details.saved'), 'success');
    } catch (e) {
      const error = toApiError(e);
      setFieldMessages(serverFieldMessages(error));
      setAlertMessage(describeOrderError(t, error, SHOWN_FIELDS));
      if (error instanceof OrderRequestError) {
        if (error.orderCode === 'PRODUCTS_UNAVAILABLE') setUnavailableIds(error.unavailableProductIds);
        if (error.orderCode === 'ORDER_NOT_EDITABLE') reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const discard = (): void => {
    setForm(formFromOrder(order));
    setFieldMessages({});
    setAlertMessage(null);
    setUnavailableIds([]);
  };

  const runTransition = async (action: TransitionAction, reason?: string): Promise<string | null> => {
    setAlertMessage(null);
    try {
      if (action === 'confirm') await ordersApi.confirm(order.id);
      else if (action === 'deliver') await ordersApi.deliver(order.id);
      else await ordersApi.cancel(order.id, reason ?? '');
      showToast(t(`orders.actions.${action}Done`), 'success');
      reload();
      return null;
    } catch (e) {
      const error = toApiError(e);
      const message = error.fields.reason?.[0] ?? describeOrderError(t, error) ?? error.message;
      setAlertMessage(message);
      if (error instanceof OrderRequestError) reload();
      return message;
    }
  };

  const customerLink =
    order.customer.id !== null && hasPermission(PERMISSIONS.CUSTOMERS.VIEW) ? (
      <Link to={`/admin/dashboard/customers/${order.customer.id}`} className="font-semibold text-primary hover:underline">{order.customer.name}</Link>
    ) : (
      <span className="font-semibold">{order.customer.name}</span>
    );

  const shown = editable
    ? { subtotal: preview.subtotal, discountAmount: preview.discountAmount, deliveryFee: preview.deliveryFee, total: preview.total }
    : { subtotal: order.subtotal, discountAmount: order.discount_amount, deliveryFee: order.delivery_fee, total: order.total };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon="receipt_long"
        title={order.number}
        subtitle={`${t(`orders.sources.${order.source}`)} · ${order.created_at ? formatOrderDate(order.created_at, i18n.language) : '-'}`}
        actions={
          <>
            {WHATSAPP_URL.test(order.whatsapp_url) && (
              <a href={order.whatsapp_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-outline-variant/30 px-4 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container-low">
                {t('orders.details.whatsapp')}
              </a>
            )}
            <Link to={`/admin/dashboard/orders/${order.id}/invoice`} className="inline-flex items-center gap-2 rounded-xl border border-outline-variant/30 px-4 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container-low">
              {t('orders.details.printInvoice')}
            </Link>
            <Link to="/admin/dashboard/orders" className="text-sm font-semibold text-primary">{t('orders.details.back')}</Link>
          </>
        }
      />

      {alertMessage && <div role="alert" className="rounded-2xl border border-error/20 bg-error/10 p-4 text-error">{alertMessage}</div>}

      <Card className="flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <OrderStatusBadge status={order.status.value} />
          {!editable && order.status.value === 'new' && <span className="text-sm text-on-surface-variant">{t('orders.details.noEditPermission')}</span>}
          {order.status.value !== 'new' && <span className="text-sm text-on-surface-variant">{t('orders.details.readOnly')}</span>}
        </div>
        <dl className="grid gap-3 text-sm md:grid-cols-2">
          <div><dt className="text-on-surface-variant">{t('orders.customer.name')}</dt><dd>{customerLink}</dd></div>
          <div><dt className="text-on-surface-variant">{t('orders.customer.phone')}</dt><dd dir="ltr" className="text-start font-semibold">{order.customer.phone}</dd></div>
          {order.cancel_reason && (
            <div className="md:col-span-2"><dt className="text-on-surface-variant">{t('orders.details.cancelReason')}</dt><dd className="font-semibold text-error">{order.cancel_reason}</dd></div>
          )}
        </dl>
        <OrderActions allowedTransitions={order.allowed_transitions} onRun={runTransition} disabled={isDirty} />
      </Card>

      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (editable) void save();
        }}
      >
        <FormSection title={t('orders.items.title')}>
          <OrderItemsEditor lines={form.lines} onChange={(lines) => patch({ lines })} money={money} readOnly={!editable} error={fieldMessages.items} unavailableIds={unavailableIds} />
        </FormSection>

        <FormSection title={t('orders.details.pricing')}>
          {editable ? (
            <div className="grid gap-4 md:grid-cols-2">
              <DiscountFields
                type={form.discountType}
                value={form.discountValue}
                onType={(discountType) => patch({ discountType })}
                onValue={(discountValue) => patch({ discountValue })}
                error={fieldMessages.discount}
              />
              <Input label={t('orders.totals.delivery')} dir="ltr" inputMode="decimal" value={form.deliveryFee} error={fieldMessages.deliveryFee} onChange={(e) => patch({ deliveryFee: e.target.value })} />
            </div>
          ) : (
            order.discount_type && (
              <p className="text-sm text-on-surface-variant">
                {t(`orders.discount.${order.discount_type}`)}: <span dir="ltr">{order.discount_value}{order.discount_type === 'percent' ? '%' : ''}</span>
              </p>
            )
          )}
          <OrderTotalsPanel {...shown} money={money} isPreview={editable} />
        </FormSection>

        <FormSection title={t('orders.details.deliveryAndNotes')}>
          {editable ? (
            <div className="grid gap-4">
              <Input label={t('orders.customer.address')} textarea rows={2} value={form.address} error={fieldMessages.address} onChange={(e) => patch({ address: e.target.value })} />
              <Input label={t('orders.customer.notes')} textarea rows={2} value={form.notes} error={fieldMessages.notes} onChange={(e) => patch({ notes: e.target.value })} />
              <Input label={t('orders.details.adminNotes')} textarea rows={2} value={form.adminNotes} error={fieldMessages.adminNotes} onChange={(e) => patch({ adminNotes: e.target.value })} />
            </div>
          ) : (
            <dl className="grid gap-3 text-sm">
              <div><dt className="text-on-surface-variant">{t('orders.customer.address')}</dt><dd className="whitespace-pre-wrap">{order.address}</dd></div>
              {order.notes && <div><dt className="text-on-surface-variant">{t('orders.customer.notes')}</dt><dd className="whitespace-pre-wrap">{order.notes}</dd></div>}
              {order.admin_notes && <div><dt className="text-on-surface-variant">{t('orders.details.adminNotes')}</dt><dd className="whitespace-pre-wrap">{order.admin_notes}</dd></div>}
            </dl>
          )}
        </FormSection>

        {editable && (
          <div className="flex justify-end gap-3">
            {isDirty && <Button type="button" variant="outline" onClick={discard} disabled={saving}>{t('orders.details.discard')}</Button>}
            <Button type="submit" disabled={saving || !isDirty}>{saving ? t('orders.details.saving') : t('orders.details.save')}</Button>
          </div>
        )}
      </form>

      <FormSection title={t('orders.timeline.title')}>
        <OrderTimeline order={order} />
      </FormSection>
    </div>
  );
};

export default OrderDetailsPage;
