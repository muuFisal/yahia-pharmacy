import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { Input } from '@/components/ui/Input/Input';
import { Switch } from '@/components/ui/Switch/Switch';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { translationPayload } from '../api/settings.payload';
import type { PlatformResponse, TranslationMap } from '../api/settings.types';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { SettingsFormShell } from './SettingsFormShell';
import { TranslatableField } from './TranslatableField';
import type { SettingsTabProps } from './settingsTab.types';

interface Values {
  orders_whatsapp_phone: string;
  default_delivery_fee: string;
  min_order_amount: string;
  currency_label: TranslationMap;
  orders_enabled: boolean;
  orders_disabled_message: TranslationMap;
}

const EMPTY: Values = {
  orders_whatsapp_phone: '',
  default_delivery_fee: '0.00',
  min_order_amount: '0.00',
  currency_label: {},
  orders_enabled: true,
  orders_disabled_message: {},
};
const FIELDS = Object.keys(EMPTY);

const fromServer = (r: PlatformResponse): Values => ({ ...r, orders_whatsapp_phone: r.orders_whatsapp_phone ?? '' });

export const PlatformTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved, onDirtyChange }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { form, save, error, fieldError } = useSettingsForm<PlatformResponse, Values>({
    group: 'platform',
    initial: EMPTY,
    fromServer,
    fields: FIELDS,
    onSaved,
    onDirtyChange,
    toPayload: (v) => ({
      orders_whatsapp_phone: v.orders_whatsapp_phone.trim(),
      default_delivery_fee: v.default_delivery_fee.trim(),
      min_order_amount: v.min_order_amount.trim(),
      currency_label: translationPayload(v.currency_label, codes),
      orders_enabled: v.orders_enabled,
      orders_disabled_message: translationPayload(v.orders_disabled_message, codes),
    }),
  });
  const { values, setValue } = form;

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={error}>
      <FormSection title={t('settings.platform.orders')} description={t('settings.platform.ordersDescription')}>
        <Switch label={t('settings.platform.ordersEnabled')} description={t('settings.platform.ordersEnabledDescription')}
          checked={values.orders_enabled} disabled={!canUpdate} onChange={(v) => setValue('orders_enabled', v)} error={fieldError('orders_enabled')} />
        <TranslatableField label={t('settings.platform.disabledMessage')} name="orders_disabled_message" textarea
          value={values.orders_disabled_message} onChange={(v) => setValue('orders_disabled_message', v)}
          locales={locales} fieldError={fieldError} />
        <Input label={t('settings.platform.whatsappPhone')} dir="ltr" inputMode="tel" value={values.orders_whatsapp_phone}
          onChange={(e) => setValue('orders_whatsapp_phone', e.target.value)} error={fieldError('orders_whatsapp_phone')} />
        <p className="text-xs text-on-surface-variant">{t('settings.platform.whatsappPhoneHint')}</p>
      </FormSection>
      <FormSection title={t('settings.platform.pricing')}>
        <div className="grid gap-4 md:grid-cols-2">
          <Input label={t('settings.platform.deliveryFee')} dir="ltr" inputMode="decimal" value={values.default_delivery_fee}
            onChange={(e) => setValue('default_delivery_fee', e.target.value)} error={fieldError('default_delivery_fee')} />
          <Input label={t('settings.platform.minOrder')} dir="ltr" inputMode="decimal" value={values.min_order_amount}
            onChange={(e) => setValue('min_order_amount', e.target.value)} error={fieldError('min_order_amount')} />
        </div>
        <TranslatableField label={t('settings.platform.currencyLabel')} name="currency_label"
          value={values.currency_label} onChange={(v) => setValue('currency_label', v)} locales={locales} fieldError={fieldError} />
      </FormSection>
    </SettingsFormShell>
  );
};

export default PlatformTab;
