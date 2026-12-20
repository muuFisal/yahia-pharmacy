import { useTranslation } from 'react-i18next';
import { describeFormError } from '@/components/shared/describeFormError';
import { useFormPage } from '@/hooks/useFormPage';
import { useBranding } from '@/hooks/useBranding';
import { settingsApi, type SettingsPayload } from '../api/settings.api';
import type { SettingGroup } from '../api/settings.types';

interface Options<R, V extends object> {
  group: SettingGroup;
  initial: V;
  fromServer: (response: R) => V;
  toPayload: (values: V) => SettingsPayload;
  /**
   * Field names rendered under their inputs (hides the generic alert for those 422s; a name also covers its
   * dotted children). Editors with list rows pass `(values) => (key) => boolean` instead, so only the keys
   * actually rendered for the current rows count as shown.
   */
  fields: readonly string[] | ((values: V) => (key: string) => boolean);
  /** Called after a successful save so the page reloads the group (files become URLs again). */
  onSaved: () => void;
}

/** Load + save one settings group, then refresh the storefront branding so the effect is immediate. */
export function useSettingsForm<R, V extends object>({ group, initial, fromServer, toPayload, fields, onSaved }: Options<R, V>) {
  const { t } = useTranslation(['dashboard', 'common']);
  const { refreshSettings } = useBranding();
  const form = useFormPage<V>({
    initial,
    load: () => settingsApi.get<R>(group).then(fromServer),
  });

  const save = () =>
    void form.submit(async (values) => {
      await settingsApi.update<R>(group, toPayload(values));
      try {
        await refreshSettings();
      } catch {
        // the settings are saved; a failed storefront refresh only means the old look lasts until the next load
      }
      onSaved();
    }, t('dashboard:settings.toast.saved'));

  const loadMessage = form.loadError
    ? form.loadError.status === 403 ? form.loadError.message : t('common:ui.form.loadError')
    : null;
  const shownFields = typeof fields === 'function' ? fields(form.values) : fields;
  const error = loadMessage ?? describeFormError(t, form.submitError, shownFields);

  return { form, save, error, fieldError: (name: string) => form.submitError?.getFieldError(name) };
}
