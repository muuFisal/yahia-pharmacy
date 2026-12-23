import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import { LocaleTabs } from '@/features/dashboard/components/LocaleTabs';
import { useLocaleTabs } from '@/features/dashboard/components/useLocaleTabs';
import { useActiveLocales, type LocaleInfo } from '@/hooks/useActiveLocales';
import type { ApiError } from '@/lib/api/errors';
import { translationPayload } from '../api/settings.payload';
import { asTranslationMap, type MessagingResponse, type TranslationMap } from '../api/settings.types';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { OrdersPhoneHint } from './OrdersPhoneHint';
import { SettingsFormShell } from './SettingsFormShell';
import { TranslatableField } from './TranslatableField';
import type { SettingsTabProps } from './settingsTab.types';

/** Mirrors `SettingDefinitions` messaging keys: max length and the only `{token}`s each template may use. */
const MESSAGE_TEMPLATES = [
  { key: 'prescription_message', max: 1000, placeholders: ['brand'] },
  { key: 'consultation_message', max: 1000, placeholders: ['brand'] },
  { key: 'contact_greeting', max: 500, placeholders: ['brand', 'name'] },
  { key: 'order_greeting', max: 500, placeholders: ['brand', 'number'] },
  { key: 'order_prescription_line', max: 300, placeholders: [] },
  { key: 'floating_label', max: 40, placeholders: [] },
] as const;

type TemplateKey = (typeof MESSAGE_TEMPLATES)[number]['key'];
type Values = Record<TemplateKey, TranslationMap>;

const KEYS = MESSAGE_TEMPLATES.map((template) => template.key);
const EMPTY = Object.fromEntries(KEYS.map((key) => [key, {}])) as Values;
const fromServer = (r: MessagingResponse): Values => Object.fromEntries(KEYS.map((key) => [key, asTranslationMap(r[key])])) as Values;
/** A single-line input is enough for short labels. */
const TEXTAREA_MIN_MAX = 120;
const token = (name: string) => `{${name}}`;

interface TemplateFieldProps {
  name: TemplateKey;
  max: number;
  placeholders: readonly string[];
  value: TranslationMap;
  onChange: (value: TranslationMap) => void;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
  submitError: ApiError | null;
  disabled: boolean;
}

/**
 * Length in characters as the backend counts them (`mb_strlen`: code points). `String.length` counts UTF-16 units,
 * so an emoji would count twice and the room check (and a native `maxlength`) would stop the admin early.
 */
const charCount = (text: string): number => [...text].length;
const clampChars = (text: string, max: number): string => (charCount(text) > max ? [...text].slice(0, max).join('') : text);

/**
 * One template: a locale tab strip, the text of the active locale, and its allowed placeholders.
 * Read-only admins get every locale stacked instead: the tab strip's buttons sit inside the disabled
 * fieldset, so they could never switch away from the default locale.
 */
const TemplateField: React.FC<TemplateFieldProps> = ({
  name, max, placeholders, value, onChange, locales, fieldError, submitError, disabled,
}) => {
  const { t } = useTranslation('dashboard');
  const title = t(`settings.messaging.keys.${name}`);
  const errorOf = (l: LocaleInfo) => fieldError(`${name}.${l.code}`) ?? (l.isDefault ? fieldError(name) : undefined);
  const hasError = (l: LocaleInfo) => errorOf(l) !== undefined;
  const { locale, setActive } = useLocaleTabs(locales, submitError, hasError);
  const text = value[locale.code] ?? '';
  const spacer = text === '' || text.endsWith(' ') ? '' : ' ';
  /** The token is inserted whole or not at all: a cut `{bra` would be rejected as a malformed placeholder. */
  const fits = (placeholder: string) => charCount(text) + spacer.length + token(placeholder).length <= max;
  const insert = (placeholder: string) => {
    if (fits(placeholder)) onChange({ ...value, [locale.code]: `${text}${spacer}${token(placeholder)}` });
  };
  const textarea = max >= TEXTAREA_MIN_MAX;

  return (
    <FormSection title={title} description={t(`settings.messaging.descriptions.${name}`)}>
      {disabled ? (
        <TranslatableField label={title} name={name} value={value} onChange={onChange} locales={locales}
          fieldError={fieldError} textarea={textarea} maxLength={max} />
      ) : (
        <>
          <LocaleTabs locales={locales} active={locale.code} onChange={setActive} hasError={hasError}
            label={`${t('settings.messaging.localeTabs')}: ${title}`}>
          <Input key={`${name}-${locale.code}`} label={`${title} (${locale.nativeName})`} dir={locale.direction}
            textarea={textarea} rows={textarea ? 4 : undefined} value={text} error={errorOf(locale)}
            onChange={(e) => onChange({ ...value, [locale.code]: clampChars(e.target.value, max) })} />
          </LocaleTabs>
        </>
      )}
      {placeholders.length === 0 ? (
        <p className="text-xs text-on-surface-variant">{t('settings.messaging.noPlaceholders')}</p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-on-surface-variant">{t('settings.messaging.allowed')}</p>
          <ul className="flex flex-col gap-2">
            {placeholders.map((placeholder) => (
              <li key={placeholder} className="flex flex-wrap items-center gap-2 text-sm text-on-surface-variant">
                <code dir="ltr" className="rounded-lg bg-surface-container-low px-2 py-0.5 font-mono text-on-surface">{token(placeholder)}</code>
                <span>{t(`settings.messaging.placeholders.${placeholder}`)}</span>
                {!disabled && (
                  <Button type="button" variant="outline" className="ms-auto" disabled={!fits(placeholder)}
                    title={fits(placeholder) ? undefined : t('settings.messaging.noRoom')}
                    aria-label={t('settings.messaging.insert', { token: token(placeholder) })} onClick={() => insert(placeholder)}>
                    {t('settings.messaging.insertShort')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </FormSection>
  );
};

/** WhatsApp message templates and the floating button label, with per-template placeholder help. */
export const MessagingTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { form, save, error, fieldError } = useSettingsForm<MessagingResponse, Values>({
    group: 'messaging',
    initial: EMPTY,
    fromServer,
    fields: KEYS,
    onSaved,
    toPayload: (v) => Object.fromEntries(KEYS.map((key) => [key, translationPayload(v[key], codes)])),
  });
  const { values, setValue } = form;

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={error}>
      <p className="text-sm text-on-surface-variant">{t('settings.messaging.intro')}</p>
      <OrdersPhoneHint />
      {MESSAGE_TEMPLATES.map((template) => (
        <TemplateField key={template.key} name={template.key} max={template.max} placeholders={template.placeholders}
          value={values[template.key]} onChange={(next) => setValue(template.key, next)} locales={locales}
          fieldError={fieldError} submitError={form.submitError} disabled={!canUpdate} />
      ))}
    </SettingsFormShell>
  );
};

export default MessagingTab;
