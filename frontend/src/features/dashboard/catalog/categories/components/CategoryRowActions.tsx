import React from 'react';
import { RowActions, type RowAbilities } from '@/features/dashboard/components/RowActions';
import type { RowAction } from '@/hooks/useRowMutations';
import type { Category } from '../api/categories.types';

interface Props {
  category: Category;
  abilities: RowAbilities;
  onAction: (action: RowAction, category: Category) => void;
}

export const CategoryRowActions: React.FC<Props> = ({ category, abilities, onAction }) => (
  <RowActions
    row={category}
    trashed={category.deleted_at !== null}
    editPath={`/admin/dashboard/catalog/categories/${category.id}/edit`}
    abilities={abilities}
    onAction={onAction}
  />
);

export default CategoryRowActions;
