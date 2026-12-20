import { normalizePhone } from '@/lib/egyptPhone';
import { validateCheckout, type CheckoutErrorKey } from '@/lib/orders/customerValidation';
import { normalizeAmount } from '@/lib/money/cents';
import type { Product } from '@/features/dashboard/catalog/products/api/products.types';
import type { AdminOrder, ManualOrderBody, OrderDiscountType, OrderEditLine, UpdateOrderBody } from '../api/orders.types';
import { totalsPreview } from './totalsPreview';

export const MAX_QUANTITY = 99;
export const MAX_LINES = 50;
export const MAX_ADMIN_NOTES = 2000;

/** One editable line. A kept line has `orderItemId`; a line added in this session has only `productId`. */
export interface OrderLine {
  key: string;
  orderItemId: number | null;
  productId: number | null;
  name: string;
  unitPrice: string;
  quantity: number;
  requiresPrescription: boolean;
  /** Admin hint: the product would not be accepted on a new order today. */
  available: boolean;
}

export interface PricingFields {
  discountType: '' | OrderDiscountType;
  discountValue: string;
  deliveryFee: string;
}

export interface OrderEditForm extends PricingFields {
  lines: OrderLine[];
  address: string;
  notes: string;
  adminNotes: string;
}

export interface ManualOrderForm extends PricingFields {
  lines: OrderLine[];
  name: string;
  phone: string;
  address: string;
  notes: string;
  adminNotes: string;
}

export type FormErrorKey = CheckoutErrorKey | 'itemsEmpty' | 'tooManyLines' | 'feeInvalid' | 'feeRequired' | 'adminNotesLength' | 'discountIncomplete' | 'discountOutOfRange';
export type FormErrors = Partial<Record<'name' | 'phone' | 'address' | 'notes' | 'adminNotes' | 'items' | 'discount' | 'deliveryFee', FormErrorKey>>;

export function formFromOrder(order: AdminOrder): OrderEditForm {
  return {
    lines: order.items.map((item) => ({
      key: `item-${item.id}`,
      orderItemId: item.id,
      productId: item.product_id,
      name: item.name_display,
      unitPrice: item.unit_price,
      quantity: item.quantity,
      requiresPrescription: item.requires_prescription,
      available: item.product_available,
    })),
    discountType: order.discount_type ?? '',
    discountValue: order.discount_value ?? '',
    deliveryFee: order.delivery_fee,
    address: order.address,
    notes: order.notes ?? '',
    adminNotes: order.admin_notes ?? '',
  };
}

export const clampQuantity = (value: number): number => (Number.isFinite(value) ? Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(value))) : 1);

type PickedProduct = Pick<Product, 'id' | 'name' | 'price' | 'requires_prescription'>;

/**
 * Adds a product at its current price. A product that is already on the order (kept or new) is never added twice
 * (the server answers 422 for that): its quantity goes up by one instead.
 */
export function addProductLine(lines: OrderLine[], product: PickedProduct): OrderLine[] {
  if (lines.some((l) => l.productId === product.id)) {
    return lines.map((l) => (l.productId === product.id ? { ...l, quantity: clampQuantity(l.quantity + 1) } : l));
  }
  return [
    ...lines,
    {
      key: `product-${product.id}`,
      orderItemId: null,
      productId: product.id,
      name: product.name,
      unitPrice: product.price,
      quantity: 1,
      requiresPrescription: product.requires_prescription,
      available: true,
    },
  ];
}

export const setLineQuantity = (lines: OrderLine[], key: string, quantity: number): OrderLine[] =>
  lines.map((l) => (l.key === key ? { ...l, quantity: clampQuantity(quantity) } : l));

export const removeLine = (lines: OrderLine[], key: string): OrderLine[] => lines.filter((l) => l.key !== key);

const toDiscountPair = (form: PricingFields): { discount_type: OrderDiscountType | null; discount_value: string | null } =>
  form.discountType === '' ? { discount_type: null, discount_value: null } : { discount_type: form.discountType, discount_value: normalizeAmount(form.discountValue) };

/** Customer-facing field checks reused for the admin (name/phone only matter on a manual order). */
function pricingAndItemsErrors(form: Pick<OrderEditForm, 'lines'> & PricingFields): FormErrors {
  const errors: FormErrors = {};
  if (form.lines.length === 0) errors.items = 'itemsEmpty';
  else if (form.lines.length > MAX_LINES) errors.items = 'tooManyLines';
  const totals = totalsPreview(form.lines, form.discountType, form.discountValue, form.deliveryFee);
  if (totals.discountError === 'incomplete') errors.discount = 'discountIncomplete';
  else if (totals.discountError === 'outOfRange') errors.discount = 'discountOutOfRange';
  if (!totals.feeValid) errors.deliveryFee = 'feeInvalid';
  return errors;
}

export function validateEditForm(form: OrderEditForm): FormErrors {
  // Only address/notes of the shared customer check apply here: name and phone are not editable on an existing order.
  const customer = validateCheckout({ name: 'xx', phone: '01000000000', address: form.address, notes: form.notes });
  const errors: FormErrors = { ...pricingAndItemsErrors(form) };
  if (customer.address) errors.address = customer.address;
  if (customer.notes) errors.notes = customer.notes;
  if (form.adminNotes.length > MAX_ADMIN_NOTES) errors.adminNotes = 'adminNotesLength';
  // An edit always sends the fee: an emptied field must not silently become 0 (typing 0 is fine).
  if (form.deliveryFee.trim() === '') errors.deliveryFee = 'feeRequired';
  return errors;
}

export function validateManualForm(form: ManualOrderForm): FormErrors {
  const customer = validateCheckout({ name: form.name, phone: form.phone, address: form.address, notes: form.notes });
  const errors: FormErrors = { ...pricingAndItemsErrors(form), ...customer };
  if (form.adminNotes.length > MAX_ADMIN_NOTES) errors.adminNotes = 'adminNotesLength';
  return errors;
}

/** Every kept line is named by `order_item_id` (a stored line that is not named gets removed by the server). */
export function toUpdateBody(form: OrderEditForm): UpdateOrderBody {
  const items: OrderEditLine[] = form.lines.map((l) =>
    l.orderItemId !== null
      ? { order_item_id: l.orderItemId, quantity: l.quantity }
      : { product_id: l.productId as number, quantity: l.quantity },
  );
  return {
    items,
    ...toDiscountPair(form),
    delivery_fee: normalizeAmount(form.deliveryFee),
    address: form.address.trim(),
    notes: form.notes.trim() || null,
    admin_notes: form.adminNotes.trim() || null,
  };
}

/** An empty delivery fee is omitted so the backend applies the platform default. */
export function toManualBody(form: ManualOrderForm): ManualOrderBody {
  const fee = normalizeAmount(form.deliveryFee);
  return {
    name: form.name.trim(),
    phone: normalizePhone(form.phone),
    address: form.address.trim(),
    notes: form.notes.trim() || null,
    items: form.lines.map((l) => ({ product_id: l.productId as number, quantity: l.quantity })),
    ...toDiscountPair(form),
    ...(fee === '' ? {} : { delivery_fee: fee }),
    admin_notes: form.adminNotes.trim() || null,
  };
}
