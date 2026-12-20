import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { FormPageShell, FormSection } from '@/components/shared/FormPageShell';
import { useBranding } from '@/hooks/useBranding';
import { useFormPage } from '@/hooks/useFormPage';
import { formatCents } from '@/lib/money/cents';
import { newIdempotencyKey } from '@/lib/idempotency';
import { OrderRequestError, ordersApi } from '../api/orders.api';
import { CustomerFields, type CustomerField } from '../components/CustomerFields';
import { DiscountFields } from '../components/DiscountFields';
import { OrderItemsEditor } from '../components/OrderItemsEditor';
import { OrderTotalsPanel } from '../components/OrderTotalsPanel';
import { useOrderMoney } from '../lib/formatOrderMoney';
import { toManualBody, validateManualForm, type ManualOrderForm } from '../lib/orderForm';
import { describeOrderError, SHOWN_FIELDS, serverFieldMessages } from '../lib/orderErrors';
import { totalsPreview } from '../lib/totalsPreview';
import { toApiError } from '@/lib/api/errors';

const EMPTY_FORM: ManualOrderForm = {
  lines: [],
  name: '',
  phone: '',
  address: '',
  notes: '',
  adminNotes: '',
  discountType: '',
  discountValue: '',
  deliveryFee: '',
};

type Messages = ReturnType<typeof serverFieldMessages>;

/** A phone-in order. The platform default delivery fee is shown as the placeholder; an empty fee lets the backend apply it. */
export const ManualOrderPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const money = useOrderMoney();
  const { settings } = useBranding();
  const defaultFee = settings?.defaultDeliveryFee;
  const attempt = useRef<{ key: string; print: string } | null>(null);
  const [clientMessages, setClientMessages] = useState<Messages>({});

  const { values, setValue, isSubmitting, submit, submitError } = useFormPage<ManualOrderForm>({
    initial: EMPTY_FORM,
  });

  const unavailableIds = submitError instanceof OrderRequestError && submitError.orderCode === 'PRODUCTS_UNAVAILABLE' ? submitError.unavailableProductIds : [];
  const defaultFeeText = defaultFee === undefined ? null : formatCents(Math.round(defaultFee * 100));
  const preview = totalsPreview(values.lines, values.discountType, values.discountValue, values.deliveryFee.trim() === '' ? (defaultFeeText ?? '') : values.deliveryFee);
  const messages: Messages = { ...(submitError ? serverFieldMessages(submitError) : {}), ...clientMessages };

  const save = (): void => {
    const errors = validateManualForm(values);
    if (Object.keys(errors).length > 0) {
      setClientMessages(Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(`orders.form.errors.${key}`)])));
      return;
    }
    setClientMessages({});
    const body = toManualBody(values);
    // The same data keeps its key (a retry returns the same order); changed data, or a 409, gets a fresh one.
    const print = JSON.stringify(body);
    if (attempt.current?.print !== print) attempt.current = { key: newIdempotencyKey(), print };
    const key = attempt.current.key;
    void submit(
      async () => {
        try {
          return await ordersApi.createManual(body, key);
        } catch (e) {
          if (toApiError(e).status === 409) attempt.current = null;
          throw e;
        }
      },
      t('orders.manual.created'),
      (order) => `/admin/dashboard/orders/${order.id}`,
    );
  };

  const customerValues: Record<CustomerField, string> = { name: values.name, phone: values.phone, address: values.address, notes: values.notes };

  return (
    <FormPageShell
      title={t('orders.manual.title')}
      backTo="/admin/dashboard/orders"
      onSubmit={save}
      isSubmitting={isSubmitting}
      error={describeOrderError(t, submitError, SHOWN_FIELDS)}
    >
      <FormSection title={t('orders.manual.customerSection')}>
        <CustomerFields values={customerValues} errors={messages} onChange={(field, value) => setValue(field, value)} />
      </FormSection>

      <FormSection title={t('orders.items.title')}>
        <OrderItemsEditor lines={values.lines} onChange={(next) => setValue('lines', next)} money={money} error={messages.items} unavailableIds={unavailableIds} />
      </FormSection>

      <FormSection title={t('orders.details.pricing')}>
        <div className="grid gap-4 md:grid-cols-2">
          <DiscountFields
            type={values.discountType}
            value={values.discountValue}
            onType={(discountType) => setValue('discountType', discountType)}
            onValue={(discountValue) => setValue('discountValue', discountValue)}
            error={messages.discount}
          />
          <div className="flex flex-col gap-1">
            <Input
              label={t('orders.totals.delivery')}
              dir="ltr"
              inputMode="decimal"
              placeholder={defaultFeeText ?? ''}
              value={values.deliveryFee}
              error={messages.deliveryFee}
              onChange={(e) => setValue('deliveryFee', e.target.value)}
            />
            <p className="text-xs text-on-surface-variant">
              {defaultFeeText === null ? t('orders.manual.feeHintNoDefault') : t('orders.manual.feeHint', { fee: money(defaultFeeText) })}
            </p>
          </div>
        </div>
        <OrderTotalsPanel subtotal={preview.subtotal} discountAmount={preview.discountAmount} deliveryFee={preview.deliveryFee} total={preview.total} money={money} isPreview />
      </FormSection>

      <FormSection title={t('orders.manual.notesSection')}>
        <Input label={t('orders.details.adminNotes')} textarea rows={2} value={values.adminNotes} error={messages.adminNotes} onChange={(e) => setValue('adminNotes', e.target.value)} />
      </FormSection>
    </FormPageShell>
  );
};

export default ManualOrderPage;
