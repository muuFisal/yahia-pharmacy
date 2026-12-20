import type { ApiError } from '@/lib/api/errors';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { LocaleTabs } from '@/features/dashboard/components/LocaleTabs';
import { useLocaleTabs } from '@/features/dashboard/components/useLocaleTabs';
import type { LocaleInfo } from '@/hooks/useActiveLocales';
import type { CategoryFormValues } from '../lib/categoryForm';

export const DESCRIPTION_MAX = 300;
export const NAME_MAX = 120;
type TextKey = 'name' | 'description';

interface Props {
  values: CategoryFormValues;
  onChange: (key: TextKey, locale: string, value: string) => void;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
  /** The failed-submit error object; a new identity means a new failed submit. */
  /** The last failed submit: a new error object makes the tabs jump to the first locale with an error. */
  submitError: ApiError | null;
}

/** One tab per active locale with that locale's name and plain-text description. */
export const CategoryLocaleFields: React.FC<Props> = ({ values, onChange, locales, fieldError, submitError }) => {
  const { t } = useTranslation('dashboard');
  const errorOf = (key: TextKey, l: LocaleInfo) => fieldError(`${key}.${l.code}`) ?? (l.isDefault ? fieldError(key) : undefined);
  const hasError = (l: LocaleInfo) => errorOf('name', l) !== undefined || errorOf('description', l) !== undefined;
  const { locale, setActive } = useLocaleTabs(locales, submitError, hasError);

  return (
    <div className="flex flex-col gap-4">
      <LocaleTabs locales={locales} active={locale.code} onChange={setActive} hasError={hasError} label={t('catalog.categories.localeTabs')}>
      <Input
        key={`name-${locale.code}`}
        label={`${t('catalog.categories.form.name')} (${locale.nativeName})`}
        dir={locale.direction}
        maxLength={NAME_MAX}
        value={values.name[locale.code] ?? ''}
        onChange={(e) => onChange('name', locale.code, e.target.value)}
        error={errorOf('name', locale)}
        required={locale.isDefault}
      />
      <Input
        key={`description-${locale.code}`}
        label={`${t('catalog.categories.form.descriptionField')} (${locale.nativeName})`}
        dir={locale.direction}
        maxLength={DESCRIPTION_MAX}
        value={values.description[locale.code] ?? ''}
        onChange={(e) => onChange('description', locale.code, e.target.value)}
        error={errorOf('description', locale)}
        textarea
        rows={4}
      />
      </LocaleTabs>
    </div>
  );
};

export default CategoryLocaleFields;
