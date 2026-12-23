import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { Input } from '@/components/ui/Input/Input';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { translationPayload } from '../api/settings.payload';
import { SOCIAL_KEYS, asTranslationMap, type ContactResponse, type TranslationMap } from '../api/settings.types';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { OrdersPhoneHint } from './OrdersPhoneHint';
import { PhoneListField } from './PhoneListField';
import { SettingsFormShell } from './SettingsFormShell';
import { TranslatableField } from './TranslatableField';
import type { SettingsTabProps } from './settingsTab.types';

interface Values {
  phones: string[];
  email: string;
  address: TranslationMap;
  map_url: string;
  working_hours: TranslationMap;
  social: Record<string, string>;
  page_title: TranslationMap;
  page_subtitle: TranslationMap;
  whatsapp_card_title: TranslationMap;
  whatsapp_card_subtitle: TranslationMap;
}

const PAGE_COPY = [
  { key: 'page_title', label: 'pageTitle', max: 120 },
  { key: 'page_subtitle', label: 'pageSubtitle', max: 300 },
  { key: 'whatsapp_card_title', label: 'whatsappCardTitle', max: 120 },
  { key: 'whatsapp_card_subtitle', label: 'whatsappCardSubtitle', max: 300 },
] as const;
const EMPTY: Values = {
  phones: [], email: '', address: {}, map_url: '', working_hours: {}, social: {},
  page_title: {}, page_subtitle: {}, whatsapp_card_title: {}, whatsapp_card_subtitle: {},
};
const FIELDS = Object.keys(EMPTY);
const MAX_PHONES = 5;

const fromServer = (r: ContactResponse): Values => ({
  phones: r.phones,
  email: r.email ?? '',
  address: r.address,
  map_url: r.map_url ?? '',
  working_hours: r.working_hours,
  social: Object.fromEntries(SOCIAL_KEYS.map((key) => [key, r.social[key] ?? ''])),
  page_title: asTranslationMap(r.page_title),
  page_subtitle: asTranslationMap(r.page_subtitle),
  whatsapp_card_title: asTranslationMap(r.whatsapp_card_title),
  whatsapp_card_subtitle: asTranslationMap(r.whatsapp_card_subtitle),
});

export const ContactTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { form, save, error, fieldError } = useSettingsForm<ContactResponse, Values>({
    group: 'contact',
    initial: EMPTY,
    fromServer,
    fields: FIELDS,
    onSaved,
    toPayload: (v) => ({
      phones: v.phones.map((phone) => phone.trim()).filter((phone) => phone !== ''),
      email: v.email.trim(),
      address: translationPayload(v.address, codes),
      map_url: v.map_url.trim(),
      working_hours: translationPayload(v.working_hours, codes),
      social: Object.fromEntries(Object.entries(v.social).map(([key, link]) => [key, link.trim()])),
      ...Object.fromEntries(PAGE_COPY.map(({ key }) => [key, translationPayload(v[key], codes)])),
    }),
  });
  const { values, setValue } = form;

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={error}>
      <FormSection title={t('settings.contact.reach')} description={t('settings.contact.reachDescription')}>
        <PhoneListField label={t('settings.contact.phone')} name="phones" value={values.phones}
          onChange={(v) => setValue('phones', v)} max={MAX_PHONES} fieldError={fieldError} />
        <OrdersPhoneHint />
        <Input label={t('settings.contact.email')} dir="ltr" type="email" value={values.email}
          onChange={(e) => setValue('email', e.target.value)} error={fieldError('email')} />
      </FormSection>
      <FormSection title={t('settings.contact.location')}>
        <TranslatableField label={t('settings.contact.address')} name="address" textarea value={values.address}
          onChange={(v) => setValue('address', v)} locales={locales} fieldError={fieldError} />
        <Input label={t('settings.contact.mapUrl')} dir="ltr" value={values.map_url}
          onChange={(e) => setValue('map_url', e.target.value)} error={fieldError('map_url')} />
        <TranslatableField label={t('settings.contact.workingHours')} name="working_hours" value={values.working_hours}
          onChange={(v) => setValue('working_hours', v)} locales={locales} fieldError={fieldError} />
      </FormSection>
      <FormSection title={t('settings.contact.page')} description={t('settings.contact.pageDescription')}>
        {PAGE_COPY.map(({ key, label, max }) => (
          <TranslatableField key={key} label={t(`settings.contact.${label}`)} name={key} maxLength={max} textarea={max > 120}
            value={values[key]} onChange={(v) => setValue(key, v)} locales={locales} fieldError={fieldError} />
        ))}
      </FormSection>
      <FormSection title={t('settings.contact.social')} description={t('settings.contact.socialDescription')}>
        <div className="grid gap-4 md:grid-cols-2">
          {SOCIAL_KEYS.map((key) => (
            <Input key={key} label={t(`settings.contact.networks.${key}`)} dir="ltr" value={values.social[key] ?? ''}
              onChange={(e) => setValue('social', { ...values.social, [key]: e.target.value })}
              error={fieldError(`social.${key}`)} />
          ))}
        </div>
      </FormSection>
    </SettingsFormShell>
  );
};

export default ContactTab;
