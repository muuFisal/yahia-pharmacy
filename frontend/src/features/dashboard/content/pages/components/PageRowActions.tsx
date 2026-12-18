import React from 'react';
import { useTranslation } from 'react-i18next';
import { RowActionButton } from '@/components/shared/RowActionButton';
import type { RowAction } from '@/hooks/useRowMutations';
import type { ContentPage } from '../api/pages.types';

export interface PageAbilities {
  /** Opening the edit screen needs update AND view (the form loads the record). */
  edit: boolean;
  delete: boolean;
  restore: boolean;
  forceDelete: boolean;
}

interface Props {
  page: ContentPage;
  abilities: PageAbilities;
  onAction: (action: RowAction, page: ContentPage) => void;
}

export const PageRowActions: React.FC<Props> = ({ page, abilities, onAction }) => {
  const { t } = useTranslation('dashboard');

  if (page.deleted_at !== null) {
    return (
      <div className="flex items-center justify-end gap-1">
        {abilities.restore && <RowActionButton icon="restore_from_trash" label={t('rowActions.restore')} onClick={() => onAction('restore', page)} />}
        {abilities.forceDelete && !page.is_system && (
          <RowActionButton icon="delete_forever" tone="danger" label={t('rowActions.forceDelete')} onClick={() => onAction('force', page)} />
        )}
      </div>
    );
  }

  // View-on-site uses a plain anchor: `path` is a same-origin storefront path from the API, opened in a new tab.
  return (
    <div className="flex items-center justify-end gap-1">
      {page.is_published && (
        <a
          href={page.path}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('content.pages.viewOnSite')}
          title={t('content.pages.viewOnSite')}
          className="inline-flex rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-icon-md">open_in_new</span>
        </a>
      )}
      {abilities.edit && <RowActionButton icon="edit" label={t('rowActions.edit')} to={`/admin/dashboard/content/pages/${page.id}/edit`} />}
      {abilities.delete && !page.is_system && (
        <RowActionButton icon="delete" tone="danger" label={t('rowActions.delete')} onClick={() => onAction('delete', page)} />
      )}
    </div>
  );
};

export default PageRowActions;
