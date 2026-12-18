import { useTranslation } from 'react-i18next';
import { RowActionButton } from '@/components/shared/RowActionButton';
import type { RowAction } from '@/hooks/useRowMutations';

export interface RowAbilities {
  /** Opening the edit screen needs update AND view (the form loads the record). */
  edit: boolean;
  delete: boolean;
  restore: boolean;
  forceDelete: boolean;
}

interface Props<T> {
  row: T;
  trashed: boolean;
  editPath: string;
  abilities: RowAbilities;
  onAction: (action: RowAction, row: T) => void;
}

/** Edit / delete (Active) or restore / force delete (Trash): shared by the FAQ and category tables. */
export function RowActions<T>({ row, trashed, editPath, abilities, onAction }: Props<T>) {
  const { t } = useTranslation('dashboard');
  return (
    <div className="flex items-center justify-end gap-1">
      {trashed ? (
        <>
          {abilities.restore && <RowActionButton icon="restore_from_trash" label={t('rowActions.restore')} onClick={() => onAction('restore', row)} />}
          {abilities.forceDelete && <RowActionButton icon="delete_forever" tone="danger" label={t('rowActions.forceDelete')} onClick={() => onAction('force', row)} />}
        </>
      ) : (
        <>
          {abilities.edit && <RowActionButton icon="edit" label={t('rowActions.edit')} to={editPath} />}
          {abilities.delete && <RowActionButton icon="delete" tone="danger" label={t('rowActions.delete')} onClick={() => onAction('delete', row)} />}
        </>
      )}
    </div>
  );
}

export default RowActions;
