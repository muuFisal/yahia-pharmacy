import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Select } from '@/components/ui/Select/Select';
import type { LocaleInfo } from '@/hooks/useActiveLocales';
import {
  CATEGORY_ROUTE_PREFIX, HTTPS_PREFIX, MENU_LABEL_MAX, MENU_LINK_TYPES, MENU_ROUTES, MENU_URL_MAX, isMenuLinkType,
  type MenuLinkValues,
} from '../../api/navigation.payload';
import type { MenuTargets } from '../../hooks/useMenuTargets';
import { IconField } from '../IconField';
import { TranslatableField } from '../TranslatableField';

interface MenuLinkFieldsProps {
  value: MenuLinkValues;
  onChange: (value: MenuLinkValues) => void;
  /** API path of the link (`header_links.items.0`); 422 keys are `{path}.{field}[.{locale}]`. */
  path: string;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
  targets: MenuTargets;
}

interface Option {
  value: string;
  label: string;
}

/**
 * One menu link: translatable label, link type, and a value input that follows the type
 * (store page select, CMS page select, or an https address). A stored target that no longer
 * exists stays selected and is flagged, so the admin can fix or remove it. Why a target list is missing
 * (permission, failure + retry, incomplete) is said once by the tab (`MenuTargetNotices`), not on every row.
 */
export const MenuLinkFields: React.FC<MenuLinkFieldsProps> = ({ value, onChange, path, locales, fieldError, targets }) => {
  const { t } = useTranslation('dashboard');
  const set = (patch: Partial<MenuLinkValues>) => onChange({ ...value, ...patch });
  const valueError = fieldError(`${path}.value`);
  const choose: Option = { value: '', label: t('settings.navigation.choose') };
  const stored = value.value.trim();

  /** Options plus the stored value when the list lacks it; `dead` when the loaded list proves it is gone. */
  const withStored = (options: Option[], known: boolean): { options: Option[]; dead: boolean } => {
    if (stored === '' || options.some((option) => option.value === stored)) return { options: [choose, ...options], dead: false };
    const label = known ? t('settings.navigation.unavailable', { value: stored }) : stored;
    return { options: [choose, ...options, { value: stored, label }], dead: known };
  };

  const valueControl = (): { control: React.ReactNode; dead: boolean } => {
    if (value.type === 'route') {
      const options: Option[] = [
        ...MENU_ROUTES.map((route) => ({ value: route.path, label: t(`settings.navigation.routes.${route.key}`) })),
        ...targets.categories.items.map((category) => ({
          value: `${CATEGORY_ROUTE_PREFIX}${category.value}`,
          label: t('settings.navigation.category', { name: category.label }),
        })),
      ];
      // an unknown category path is only provably dead once the complete category list has loaded
      const categoryPath = stored.startsWith(CATEGORY_ROUTE_PREFIX);
      const known = !categoryPath || targets.categories.status === 'ready';
      const { options: all, dead } = withStored(options, known);
      const label = t('settings.navigation.routeValue');
      return {
        dead,
        control: (
          <div className="flex flex-col gap-1">
            <Select label={label} aria-label={label} value={value.value} options={all} error={valueError}
              onChange={(e) => set({ value: e.target.value })} />
            {targets.categories.status === 'loading' && (
              <p className="text-xs text-on-surface-variant">{t('settings.navigation.targets.categories.loading')}</p>
            )}
          </div>
        ),
      };
    }
    if (value.type === 'page') {
      const pages = targets.pages;
      const label = t('settings.navigation.pageValue');
      if (pages.status === 'loading') {
        // a disabled select keeps the stored slug visible until the list arrives
        const loadingOptions = [{ value: value.value, label: stored === '' ? t('settings.navigation.targets.loading') : stored }];
        return {
          dead: false,
          control: <Select label={label} aria-label={label} value={value.value} options={loadingOptions} disabled
            error={valueError} onChange={() => undefined} />,
        };
      }
      if (pages.status !== 'ready') {
        return {
          dead: false,
          control: (
            <div className="flex flex-col gap-1">
              <Input label={t('settings.navigation.pageSlug')} dir="ltr" maxLength={MENU_URL_MAX} value={value.value}
                error={valueError} onChange={(e) => set({ value: e.target.value })} />
            </div>
          ),
        };
      }
      const { options, dead } = withStored(pages.items, true);
      return {
        dead,
        control: <Select label={label} aria-label={label} value={value.value} options={options} error={valueError}
          onChange={(e) => set({ value: e.target.value })} />,
      };
    }
    const insecure = value.type === 'url' && stored !== '' && !stored.toLowerCase().startsWith(HTTPS_PREFIX);
    return {
      dead: false,
      control: (
        <div className="flex flex-col gap-1">
          <Input label={t(value.type === 'url' ? 'settings.navigation.urlValue' : 'settings.navigation.value')} dir="ltr"
            type={value.type === 'url' ? 'url' : 'text'} inputMode="url" maxLength={MENU_URL_MAX} value={value.value}
            error={valueError ?? (insecure ? t('settings.navigation.urlHttpsOnly') : undefined)}
            onChange={(e) => set({ value: e.target.value })} />
          {value.type === 'url' && <p className="text-xs text-on-surface-variant">{t('settings.navigation.urlHint')}</p>}
        </div>
      ),
    };
  };

  const typeOptions: Option[] = MENU_LINK_TYPES.map((type) => ({ value: type, label: t(`settings.navigation.types.${type}`) }));
  const typeLabel = t('settings.navigation.type');
  const { control, dead } = valueControl();

  return (
    <div className="flex flex-col gap-3">
      <TranslatableField label={t('settings.navigation.label')} name={`${path}.label`} value={value.label} required
        maxLength={MENU_LABEL_MAX} locales={locales} fieldError={fieldError} onChange={(label) => set({ label })} />
      <div className="grid gap-3 md:grid-cols-2">
        <Select label={typeLabel} aria-label={typeLabel} value={value.type} error={fieldError(`${path}.type`)}
          options={isMenuLinkType(value.type) ? typeOptions : [choose, ...typeOptions]}
          // the value of one type means nothing for another: switching starts from an empty value
          onChange={(e) => set({ type: e.target.value, value: '' })} />
        {control}
      </div>
      {dead && (
        <p role="status" className="rounded-2xl bg-error/10 p-3 text-xs text-error">{t('settings.navigation.deadLink')}</p>
      )}
      <IconField label={t('settings.navigation.icon')} value={value.icon} error={fieldError(`${path}.icon`)}
        onChange={(icon) => set({ icon })} />
    </div>
  );
};
