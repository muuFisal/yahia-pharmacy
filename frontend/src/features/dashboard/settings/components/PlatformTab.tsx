import React, { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { Input } from '@/components/ui/Input/Input';
import { Switch } from '@/components/ui/Switch/Switch';
import { FIELD_CLASS, FIELD_ERROR_CLASS } from '@/components/ui/Input/fieldClasses';
import { cn } from '@/lib/cn';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { translationPayload } from '../api/settings.payload';
import { asTranslationMap, type PlatformResponse, type TranslationMap } from '../api/settings.types';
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
  currency_code: string;
  business_timezone: string;
  delivery_note: TranslationMap;
  estimate_note: TranslationMap;
  stock_label: TranslationMap;
}

const EMPTY: Values = {
  orders_whatsapp_phone: '',
  default_delivery_fee: '0.00',
  min_order_amount: '0.00',
  currency_label: {},
  // Fail closed like the backend default: a form that never loaded must not switch ordering on when saved.
  orders_enabled: false,
  orders_disabled_message: {},
  currency_code: '',
  business_timezone: '',
  delivery_note: {},
  estimate_note: {},
  stock_label: {},
};
const FIELDS = Object.keys(EMPTY);
const POLICY_COPY = [
  { key: 'delivery_note', label: 'deliveryNote', max: 300 },
  { key: 'estimate_note', label: 'estimateNote', max: 300 },
  { key: 'stock_label', label: 'stockLabel', max: 40 },
] as const;

/**
 * IANA zones known to this browser, plus `UTC` (V8 lists only canonical zones and omits it). The backend
 * validates against PHP's list (`timezone:all`). Read once per mount (~400 zones; it never changes at runtime).
 */
function businessTimeZones(): string[] {
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return zones.includes('UTC') ? zones : [...zones, 'UTC'];
}

const fromServer = (r: PlatformResponse): Values => ({
  orders_whatsapp_phone: r.orders_whatsapp_phone ?? '',
  default_delivery_fee: r.default_delivery_fee,
  min_order_amount: r.min_order_amount,
  currency_label: asTranslationMap(r.currency_label),
  orders_enabled: r.orders_enabled,
  orders_disabled_message: asTranslationMap(r.orders_disabled_message),
  currency_code: r.currency_code ?? '',
  business_timezone: r.business_timezone ?? '',
  delivery_note: asTranslationMap(r.delivery_note),
  estimate_note: asTranslationMap(r.estimate_note),
  stock_label: asTranslationMap(r.stock_label),
});

const orNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

export const PlatformTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { form, save, error, fieldError } = useSettingsForm<PlatformResponse, Values>({
    group: 'platform',
    initial: EMPTY,
    fromServer,
    fields: FIELDS,
    onSaved,
    toPayload: (v) => ({
      orders_whatsapp_phone: v.orders_whatsapp_phone.trim(),
      default_delivery_fee: v.default_delivery_fee.trim(),
      min_order_amount: v.min_order_amount.trim(),
      currency_label: translationPayload(v.currency_label, codes),
      orders_enabled: v.orders_enabled,
      orders_disabled_message: translationPayload(v.orders_disabled_message, codes),
      currency_code: orNull(v.currency_code.toUpperCase()),
      business_timezone: orNull(v.business_timezone),
      ...Object.fromEntries(POLICY_COPY.map(({ key }) => [key, translationPayload(v[key], codes)])),
    }),
  });
  const { values, setValue } = form;
  const zoneId = useId();
  const zoneError = fieldError('business_timezone');
  // a stored zone this browser does not list (e.g. a PHP-only alias) stays selectable instead of being lost
  const known = useMemo(() => businessTimeZones(), []);
  const zones = values.business_timezone !== '' && !known.includes(values.business_timezone)
    ? [values.business_timezone, ...known] : known;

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
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Input label={t('settings.platform.currencyCode')} dir="ltr" maxLength={3} autoCapitalize="characters"
              value={values.currency_code} error={fieldError('currency_code')}
              onChange={(e) => setValue('currency_code', e.target.value.toUpperCase())} />
            <p className="text-xs text-on-surface-variant">{t('settings.platform.currencyCodeHint')}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            {/* Native select on purpose (~420 zones): the browser's own list scrolls fast and jumps by typing. */}
            <label htmlFor={zoneId} className="font-label-md text-label-md text-on-surface-variant">
              {t('settings.platform.timezone')}
            </label>
            <select id={zoneId} dir="ltr" value={values.business_timezone} aria-invalid={zoneError ? true : undefined}
              aria-describedby={zoneError ? `${zoneId}-error ${zoneId}-hint` : `${zoneId}-hint`}
              onChange={(e) => setValue('business_timezone', e.target.value)}
              className={cn(FIELD_CLASS, 'dark:[color-scheme:dark]', zoneError && FIELD_ERROR_CLASS)}>
              <option value="">{t('settings.platform.timezoneNone')}</option>
              {zones.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
            </select>
            {zoneError && <p id={`${zoneId}-error`} role="alert" className="text-caption font-caption text-error">{zoneError}</p>}
            <p id={`${zoneId}-hint`} className="text-xs text-on-surface-variant">{t('settings.platform.timezoneHint')}</p>
          </div>
        </div>
      </FormSection>
      <FormSection title={t('settings.platform.storeCopy')} description={t('settings.platform.storeCopyDescription')}>
        {POLICY_COPY.map(({ key, label, max }) => (
          <TranslatableField key={key} label={t(`settings.platform.${label}`)} name={key} maxLength={max} textarea={max > 120}
            value={values[key]} onChange={(v) => setValue(key, v)} locales={locales} fieldError={fieldError} />
        ))}
      </FormSection>
    </SettingsFormShell>
  );
};

export default PlatformTab;
