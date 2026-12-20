import React from 'react';
import { RowActions, type RowAbilities } from '@/features/dashboard/components/RowActions';
import type { RowAction } from '@/hooks/useRowMutations';
import type { Product } from '../api/products.types';

interface Props {
  product: Product;
  abilities: RowAbilities;
  onAction: (action: RowAction, product: Product) => void;
}

export const ProductRowActions: React.FC<Props> = ({ product, abilities, onAction }) => (
  <RowActions
    row={product}
    trashed={product.deleted_at !== null}
    editPath={`/admin/dashboard/catalog/products/${product.id}/edit`}
    abilities={abilities}
    onAction={onAction}
  />
);

export default ProductRowActions;
