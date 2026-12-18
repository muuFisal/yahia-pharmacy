import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { Button } from '@/components/ui/Button/Button';
import { Switch } from '@/components/ui/Switch/Switch';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { translationPayload } from '../api/settings.payload';
import type { AnnouncementResponse, TranslationMap } from '../api/settings.types';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { SettingsFormShell } from './SettingsFormShell';
import { TranslatableField } from './TranslatableField';
import type { SettingsTabProps } from './settingsTab.types';

interface Values {
  enabled: boolean;
  items: TranslationMap[];
}

const EMPTY: Values = { enabled: false, items: [] };
const FIELDS = ['enabled', 'items'];
const MAX_ITEMS = 10;

export const AnnouncementTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved, onDirtyChange }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { form, save, error, fieldError } = useSettingsForm<AnnouncementResponse, Values>({
    group: 'announcement',
    initial: EMPTY,
    fromServer: (r) => ({ enabled: r.enabled, items: r.items }),
    fields: FIELDS,
    onSaved,
    onDirtyChange,
    toPayload: (v) => ({
      enabled: v.enabled,
      items: v.items.map((item) => translationPayload(item, codes)),
    }),
  });
  const { values, setValue } = form;
  const setItem = (index: number, next: TranslationMap) =>
    setValue('items', values.items.map((item, i) => (i === index ? next : item)));

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={error}>
      <FormSection title={t('settings.announcement.bar')} description={t('settings.announcement.barDescription')}>
        <Switch label={t('settings.announcement.enabled')} description={t('settings.announcement.enabledDescription')}
          checked={values.enabled} disabled={!canUpdate} onChange={(v) => setValue('enabled', v)} />
      </FormSection>
      <FormSection title={t('settings.announcement.items')} description={t('settings.announcement.itemsDescription')}>
        {values.items.length === 0 && (
          <p className="text-sm text-on-surface-variant">{t('settings.announcement.empty')}</p>
        )}
        {values.items.map((item, index) => {
          const removeLabel = `${t('settings.announcement.removeItem')} ${index + 1}`;
          return (
          <div key={index} className="flex items-start gap-2 rounded-2xl border border-outline-variant/20 p-4">
            <div className="min-w-0 flex-1">
              <TranslatableField label={`${t('settings.announcement.item')} ${index + 1}`} name={`items.${index}`}
                value={item} onChange={(next) => setItem(index, next)} locales={locales} fieldError={fieldError} />
            </div>
            <Button type="button" variant="outline" className="shrink-0"
              aria-label={removeLabel}
              onClick={() => setValue('items', values.items.filter((_, i) => i !== index))}>
              <span aria-hidden="true" className="material-symbols-outlined">delete</span>
            </Button>
          </div>
          );
        })}
        {fieldError('items') && <span role="alert" className="text-caption font-caption text-error">{fieldError('items')}</span>}
        {values.items.length < MAX_ITEMS && (
          <div>
            <Button type="button" variant="outline" onClick={() => setValue('items', [...values.items, {}])}>
              {t('settings.announcement.addItem')}
            </Button>
          </div>
        )}
      </FormSection>
    </SettingsFormShell>
  );
};

export default AnnouncementTab;
