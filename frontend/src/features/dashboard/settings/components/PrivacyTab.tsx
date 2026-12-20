import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { Input } from '@/components/ui/Input/Input';
import { Select } from '@/components/ui/Select/Select';
import { Switch } from '@/components/ui/Switch/Switch';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { translationPayload } from '../api/settings.payload';
import { asTranslationMap, type PrivacyResponse, type TranslationMap } from '../api/settings.types';
import { useMenuTargets } from '../hooks/useMenuTargets';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { SettingsFormShell } from './SettingsFormShell';
import { TranslatableField } from './TranslatableField';
import { TargetListNotice } from './navigation/TargetListNotice';
import type { SettingsTabProps } from './settingsTab.types';

interface Values {
  consent_enabled: boolean;
  consent_text: TranslationMap;
  accept_label: TranslationMap;
  decline_label: TranslationMap;
  policy_page: string;
}

const EMPTY: Values = { consent_enabled: false, consent_text: {}, accept_label: {}, decline_label: {}, policy_page: '' };
const FIELDS = Object.keys(EMPTY);
const SLUG_MAX = 200;

const fromServer = (r: PrivacyResponse): Values => ({
  consent_enabled: r.consent_enabled === true,
  consent_text: asTranslationMap(r.consent_text),
  accept_label: asTranslationMap(r.accept_label),
  decline_label: asTranslationMap(r.decline_label),
  policy_page: typeof r.policy_page === 'string' ? r.policy_page : '',
});

/** Cookie consent banner copy and switch, plus the CMS page it links to as the privacy policy. */
export const PrivacyTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { pages } = useMenuTargets({ categories: false });
  const { form, save, error, fieldError } = useSettingsForm<PrivacyResponse, Values>({
    group: 'privacy',
    initial: EMPTY,
    fromServer,
    fields: FIELDS,
    onSaved,
    toPayload: (v) => ({
      consent_enabled: v.consent_enabled,
      consent_text: translationPayload(v.consent_text, codes),
      accept_label: translationPayload(v.accept_label, codes),
      decline_label: translationPayload(v.decline_label, codes),
      policy_page: v.policy_page.trim() === '' ? null : v.policy_page.trim(),
    }),
  });
  const { values, setValue } = form;
  const policyLabel = t('settings.privacy.policyPage');
  const stored = values.policy_page;
  const dead = pages.status === 'ready' && stored !== '' && !pages.items.some((page) => page.value === stored);
  const options = [
    { value: '', label: t('settings.privacy.none') },
    ...pages.items,
    ...(dead ? [{ value: stored, label: t('settings.navigation.unavailable', { value: stored }) }] : []),
  ];
  // while the list loads, a disabled select keeps the stored slug visible
  const loadingOptions = [{ value: stored, label: stored === '' ? t('settings.navigation.targets.loading') : stored }];

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={error}
      notices={<TargetListNotice list={pages} kind="pages" />}>
      <FormSection title={t('settings.privacy.consent')} description={t('settings.privacy.consentDescription')}>
        <Switch label={t('settings.privacy.enabled')} ariaLabel={t('settings.privacy.enabled')} description={t('settings.privacy.enabledDescription')}
          checked={values.consent_enabled} disabled={!canUpdate} error={fieldError('consent_enabled')}
          onChange={(v) => setValue('consent_enabled', v)} />
        <TranslatableField label={t('settings.privacy.text')} name="consent_text" textarea maxLength={300}
          value={values.consent_text} onChange={(v) => setValue('consent_text', v)} locales={locales} fieldError={fieldError} />
        <div className="grid gap-4 md:grid-cols-2">
          <TranslatableField label={t('settings.privacy.accept')} name="accept_label" maxLength={40}
            value={values.accept_label} onChange={(v) => setValue('accept_label', v)} locales={locales} fieldError={fieldError} />
          <TranslatableField label={t('settings.privacy.decline')} name="decline_label" maxLength={40}
            value={values.decline_label} onChange={(v) => setValue('decline_label', v)} locales={locales} fieldError={fieldError} />
        </div>
      </FormSection>
      <FormSection title={t('settings.privacy.policy')} description={t('settings.privacy.policyDescription')}>
        {pages.status === 'loading' && (
          <Select label={policyLabel} aria-label={policyLabel} value={stored} options={loadingOptions} disabled
            error={fieldError('policy_page')} onChange={() => undefined} />
        )}
        {pages.status === 'ready' && (
          <Select label={policyLabel} aria-label={policyLabel} value={stored} options={options} error={fieldError('policy_page')}
            onChange={(e) => setValue('policy_page', e.target.value)} />
        )}
        {pages.status !== 'loading' && pages.status !== 'ready' && (
          <Input label={t('settings.navigation.pageSlug')} dir="ltr" maxLength={SLUG_MAX} value={stored}
            error={fieldError('policy_page')} onChange={(e) => setValue('policy_page', e.target.value)} />
        )}
        {dead && <p role="status" className="rounded-2xl bg-error/10 p-3 text-xs text-error">{t('settings.privacy.deadPage')}</p>}
      </FormSection>
    </SettingsFormShell>
  );
};

export default PrivacyTab;
