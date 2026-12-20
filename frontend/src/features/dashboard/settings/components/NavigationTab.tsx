import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { describeFormError } from '@/components/shared/describeFormError';
import { Switch } from '@/components/ui/Switch/Switch';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import {
  CATEGORY_ROUTE_PREFIX, MAX_COLUMN_LINKS, MAX_FOOTER_COLUMNS, MAX_HEADER_LINKS, MENU_LABEL_MAX,
  emptyNavigation, navigationErrorShown, navigationFromServer, navigationPayload, newFooterColumn, newMenuLink,
  type MenuLinkValues, type NavigationResponse, type NavigationValues,
} from '../api/navigation.payload';
import { useMenuTargets } from '../hooks/useMenuTargets';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { MenuLinkFields } from './navigation/MenuLinkFields';
import { TargetListNotice } from './navigation/TargetListNotice';
import { RepeaterField } from './RepeaterField';
import { SettingsFormShell } from './SettingsFormShell';
import { TranslatableField } from './TranslatableField';
import type { SettingsTabProps } from './settingsTab.types';

const EMPTY = emptyNavigation();

/** Storefront menus: the header links and the titled footer columns, each link typed route / page / https URL. */
export const NavigationTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const targets = useMenuTargets();
  const { form, save, error, fieldError: rawFieldError } = useSettingsForm<NavigationResponse, NavigationValues>({
    group: 'navigation',
    initial: EMPTY,
    fromServer: navigationFromServer,
    fields: navigationErrorShown,
    onSaved,
    toPayload: (v) => navigationPayload(v, codes),
  });
  const { values, setValue } = form;
  const { header_links: header, footer_columns: footer } = values;
  // 422 keys carry row indexes: once a row is added, moved or removed they may point at the wrong row, so the
  // row messages are dropped and the generic alert says the last save failed until the next save.
  const [staleError, setStaleError] = useState<typeof form.submitError>(null);
  const stale = form.submitError !== null && form.submitError === staleError;
  const markStale = () => setStaleError(form.submitError);
  const fieldError = (name: string) => (stale ? undefined : rawFieldError(name));
  const alert = stale ? describeFormError(t, form.submitError, () => false) : error;

  // Which target lists matter: categories only when a row points at a category (or the list failed), pages
  // only when a row is a CMS page link. Each notice appears once for the whole editor.
  const allLinks = [...header.items, ...footer.items.flatMap((column) => column.links)];
  const usesCategory = allLinks.some((link) => link.type === 'route' && link.value.trim().startsWith(CATEGORY_ROUTE_PREFIX));
  const usesPage = allLinks.some((link) => link.type === 'page');
  const notices = (
    <>
      {(targets.categories.status !== 'forbidden' || usesCategory) && <TargetListNotice list={targets.categories} kind="categories" />}
      {usesPage && <TargetListNotice list={targets.pages} kind="pages" />}
    </>
  );

  const links = (label: string, path: string, items: MenuLinkValues[], max: number, onChange: (next: MenuLinkValues[]) => void) => (
    <RepeaterField<MenuLinkValues> label={label} items={items} maxItems={max} error={fieldError(path)} blankHint={false}
      newItem={newMenuLink} onChange={onChange} onStructureChange={markStale}
      renderItem={(item, index, update) => (
        <MenuLinkFields value={item} onChange={update} path={`${path}.${index}`} locales={locales} fieldError={fieldError} targets={targets} />
      )} />
  );

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={alert}
      notices={notices}>
      <FormSection title={t('settings.navigation.header')} description={t('settings.navigation.headerDescription')}>
        <Switch label={t('settings.navigation.headerVisible')} ariaLabel={t('settings.navigation.headerVisible')}
          checked={header.visible} disabled={!canUpdate} error={fieldError('header_links.visible')}
          onChange={(visible) => setValue('header_links', { ...header, visible })} />
        {links(t('settings.navigation.headerLinks'), 'header_links.items', header.items, MAX_HEADER_LINKS,
          (items) => setValue('header_links', { ...header, items }))}
      </FormSection>
      <FormSection title={t('settings.navigation.footer')} description={t('settings.navigation.footerDescription')}>
        <Switch label={t('settings.navigation.footerVisible')} ariaLabel={t('settings.navigation.footerVisible')}
          checked={footer.visible} disabled={!canUpdate} error={fieldError('footer_columns.visible')}
          onChange={(visible) => setValue('footer_columns', { ...footer, visible })} />
        <RepeaterField label={t('settings.navigation.columns')} items={footer.items} maxItems={MAX_FOOTER_COLUMNS}
          error={fieldError('footer_columns.items')} newItem={newFooterColumn} onStructureChange={markStale}
          onChange={(items) => setValue('footer_columns', { ...footer, items })}
          renderItem={(column, index, update) => {
            const path = `footer_columns.items.${index}`;
            return (
              <div className="flex flex-col gap-3">
                <TranslatableField label={t('settings.navigation.columnTitle')} name={`${path}.title`} value={column.title}
                  maxLength={MENU_LABEL_MAX} locales={locales} fieldError={fieldError}
                  onChange={(title) => update({ ...column, title })} />
                {links(t('settings.navigation.columnLinks'), `${path}.links`, column.links, MAX_COLUMN_LINKS,
                  (next) => update({ ...column, links: next }))}
              </div>
            );
          }} />
      </FormSection>
    </SettingsFormShell>
  );
};

export default NavigationTab;
