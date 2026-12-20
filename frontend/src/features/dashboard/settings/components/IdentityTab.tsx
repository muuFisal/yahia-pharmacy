import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { Input } from '@/components/ui/Input/Input';
import { Select } from '@/components/ui/Select/Select';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { DESIGN_TOKENS } from '@/theme/tokens';
import { SETTINGS_COLOR_KEYS, type SettingsColorMode } from '@/lib/settingsColors';
import { imageFields, toFormData, toImageState, translationPayload } from '../api/settings.payload';
import { asTranslationMap, type IdentityResponse, type ImageState, type TranslationMap } from '../api/settings.types';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { ColorPairField } from './ColorPairField';
import { ImageField } from '@/features/dashboard/components/ImageField';
import { ColorContrastHints } from './ColorContrastHints';
import { SettingsFormShell } from './SettingsFormShell';
import { TranslatableField } from './TranslatableField';
import type { SettingsTabProps } from './settingsTab.types';

interface Values {
  brand_name: TranslationMap;
  short_description: TranslationMap;
  tagline: TranslationMap;
  footer_credit: TranslationMap;
  logo_light: ImageState;
  logo_dark: ImageState;
  logo_icon: ImageState;
  favicon: ImageState;
  colors: Record<SettingsColorMode, Record<string, string>>;
  font: string;
  roundness: string;
}

const EMPTY: Values = {
  brand_name: {},
  short_description: {},
  tagline: {},
  footer_credit: {},
  logo_light: toImageState(null),
  logo_dark: toImageState(null),
  logo_icon: toImageState(null),
  favicon: toImageState(null),
  colors: { light: {}, dark: {} },
  font: DESIGN_TOKENS.fonts[0].id,
  roundness: '',
};

const FIELDS = ['brand_name', 'short_description', 'tagline', 'footer_credit', 'logo_light', 'logo_dark', 'logo_icon', 'favicon', 'colors', 'font', 'roundness'];
const FOOTER_CREDIT_MAX = 120;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon'] as const;
const FAVICON_TYPES = ['image/png', 'image/x-icon', 'image/vnd.microsoft.icon'] as const;

const pickColors = (set: IdentityResponse['colors']['light']): Record<string, string> =>
  Object.fromEntries(SETTINGS_COLOR_KEYS.map((key) => [key, set?.[key] ?? '']));

const fromServer = (r: IdentityResponse): Values => ({
  brand_name: r.brand_name,
  short_description: r.short_description,
  tagline: r.tagline ?? {},
  footer_credit: asTranslationMap(r.footer_credit),
  logo_light: toImageState(r.logo_light_url),
  logo_dark: toImageState(r.logo_dark_url),
  logo_icon: toImageState(r.logo_icon_url ?? null),
  favicon: toImageState(r.favicon_url),
  colors: { light: pickColors(r.colors.light), dark: pickColors(r.colors.dark) },
  font: r.font,
  roundness: r.roundness ?? '',
});

export const IdentityTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { form, save, error, fieldError } = useSettingsForm<IdentityResponse, Values>({
    group: 'identity',
    initial: EMPTY,
    fromServer,
    fields: FIELDS,
    onSaved,
    toPayload: (v) =>
      toFormData({
        brand_name: translationPayload(v.brand_name, codes),
        short_description: translationPayload(v.short_description, codes),
        tagline: translationPayload(v.tagline, codes),
        footer_credit: translationPayload(v.footer_credit, codes),
        colors: v.colors,
        font: v.font,
        roundness: v.roundness.trim(),
        ...imageFields('logo_light', v.logo_light),
        ...imageFields('logo_dark', v.logo_dark),
        ...imageFields('logo_icon', v.logo_icon),
        ...imageFields('favicon', v.favicon),
      }),
  });
  const { values, setValue } = form;
  const setColor = (key: string) => (mode: SettingsColorMode, value: string) =>
    setValue('colors', { ...values.colors, [mode]: { ...values.colors[mode], [key]: value } });

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={error}>
      <FormSection title={t('settings.identity.brand')} description={t('settings.identity.brandDescription')}>
        <TranslatableField label={t('settings.identity.brandName')} name="brand_name" required value={values.brand_name}
          onChange={(v) => setValue('brand_name', v)} locales={locales} fieldError={fieldError} />
        <TranslatableField label={t('settings.identity.shortDescription')} name="short_description" textarea
          value={values.short_description} onChange={(v) => setValue('short_description', v)} locales={locales} fieldError={fieldError} />
        <TranslatableField label={t('settings.identity.tagline')} name="tagline"
          value={values.tagline} onChange={(v) => setValue('tagline', v)} locales={locales} fieldError={fieldError} />
        <TranslatableField label={t('settings.identity.footerCredit')} name="footer_credit" maxLength={FOOTER_CREDIT_MAX}
          hint={t('settings.identity.footerCreditHint')} value={values.footer_credit}
          onChange={(v) => setValue('footer_credit', v)} locales={locales} fieldError={fieldError} />
      </FormSection>
      <FormSection title={t('settings.identity.images')} description={t('settings.identity.imagesDescription')}>
        <ImageField label={t('settings.identity.logoLight')} value={values.logo_light} accept={LOGO_TYPES}
          onChange={(v) => setValue('logo_light', v)} error={fieldError('logo_light')} />
        <ImageField label={t('settings.identity.logoDark')} value={values.logo_dark} accept={LOGO_TYPES}
          onChange={(v) => setValue('logo_dark', v)} error={fieldError('logo_dark')} />
        <ImageField label={t('settings.identity.logoIcon')} value={values.logo_icon} accept={LOGO_TYPES}
          hint={t('settings.identity.logoIconHint')} onChange={(v) => setValue('logo_icon', v)} error={fieldError('logo_icon')} />
        <ImageField label={t('settings.identity.favicon')} value={values.favicon} accept={FAVICON_TYPES}
          onChange={(v) => setValue('favicon', v)} error={fieldError('favicon')} />
      </FormSection>
      <FormSection title={t('settings.identity.colors')} description={t('settings.identity.colorsDescription')}>
        <div className="flex flex-col gap-3">
          {SETTINGS_COLOR_KEYS.map((key) => (
            <ColorPairField key={key} colorKey={key} label={t(`settings.colors.keys.${key}`)}
              light={values.colors.light[key] ?? ''} dark={values.colors.dark[key] ?? ''}
              onChange={setColor(key)} fieldError={fieldError} />
          ))}
        </div>
        <ColorContrastHints colors={values.colors} />
      </FormSection>
      <FormSection title={t('settings.identity.typography')}>
        <Select label={t('settings.identity.font')} value={values.font} disabled={!canUpdate}
          onChange={(e) => setValue('font', e.target.value)}
          options={DESIGN_TOKENS.fonts.map((font) => ({ value: font.id, label: font.label }))} />
        <Input label={t('settings.identity.roundness')} dir="ltr" value={values.roundness}
          onChange={(e) => setValue('roundness', e.target.value)} error={fieldError('roundness')} />
        <p className="text-xs text-on-surface-variant">{t('settings.identity.roundnessHint')}</p>
      </FormSection>
    </SettingsFormShell>
  );
};

export default IdentityTab;
