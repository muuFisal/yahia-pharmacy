import type { TFunction } from 'i18next';
import { describeFormError } from '@/components/shared/describeFormError';
import type { ApiError } from '@/lib/api/errors';
import { OrderRequestError } from '../api/orders.api';

/** Business 422 codes get their own localized message; everything else falls back to the shared form-error rule. */
export function describeOrderError(t: TFunction, error: ApiError | null, shownFields: readonly string[] = []): string | null {
  if (error instanceof OrderRequestError) {
    switch (error.orderCode) {
      case 'ORDER_NOT_EDITABLE':
        return t('dashboard:orders.errors.notEditable');
      case 'PRODUCTS_UNAVAILABLE':
        return t('dashboard:orders.errors.productsUnavailable');
      case 'ORDER_INVALID_TRANSITION':
        return t('dashboard:orders.errors.invalidTransition');
    }
  }
  return describeFormError(t, error, shownFields);
}

/** Server field errors keyed by form area (`items.N.quantity` counts as `items`). */
export function serverFieldMessages(error: ApiError): Partial<Record<'name' | 'phone' | 'address' | 'notes' | 'adminNotes' | 'items' | 'discount' | 'deliveryFee', string>> {
  const first = (prefix: string): string | undefined => {
    const key = Object.keys(error.fields).find((k) => k === prefix || k.startsWith(`${prefix}.`));
    return key ? error.fields[key]?.[0] : undefined;
  };
  return {
    name: first('name'),
    phone: first('phone'),
    address: first('address'),
    notes: first('notes'),
    adminNotes: first('admin_notes'),
    items: first('items'),
    discount: first('discount_value') ?? first('discount_type'),
    deliveryFee: first('delivery_fee'),
  };
}

export const SHOWN_FIELDS = ['name', 'phone', 'address', 'notes', 'admin_notes', 'items', 'discount_value', 'discount_type', 'delivery_fee'] as const;
