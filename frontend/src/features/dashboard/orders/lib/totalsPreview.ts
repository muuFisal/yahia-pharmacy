import { addCents, formatCents, multiplyCents, parseCents } from '@/lib/money/cents';
import type { OrderDiscountType } from '../api/orders.types';

export interface PreviewLine {
  unitPrice: string;
  quantity: number;
}

export type DiscountError = 'incomplete' | 'outOfRange';

export interface TotalsPreview {
  subtotal: string;
  discountAmount: string;
  deliveryFee: string;
  total: string;
  /** null when the discount is absent or valid. */
  discountError: DiscountError | null;
  /** false when the delivery fee is not a 0-10000 amount with at most 2 decimals. */
  feeValid: boolean;
}

const MAX_FEE_CENTS = 1_000_000;

/**
 * Display-only mirror of the backend `OrderTotals` (integer cents, percent rounded half-up, fixed capped at the subtotal).
 * The server stays authoritative. An invalid discount counts as zero, an empty fee as zero.
 */
export function totalsPreview(
  lines: readonly PreviewLine[],
  discountType: '' | OrderDiscountType,
  discountValue: string,
  deliveryFee: string,
): TotalsPreview {
  const subtotalCents = lines.reduce((sum, l) => addCents(sum, multiplyCents(parseCents(l.unitPrice) ?? 0, l.quantity)), 0);

  const feeText = deliveryFee.trim();
  const feeParsed = feeText === '' ? 0 : parseCents(feeText);
  const feeValid = feeParsed !== null && feeParsed <= MAX_FEE_CENTS;
  const feeCents = feeValid ? feeParsed : 0;

  let discountCents = 0;
  let discountError: DiscountError | null = null;
  const valueText = discountValue.trim();
  if (discountType === '' && valueText === '') {
    // No discount.
  } else if (discountType === '' || valueText === '') {
    discountError = 'incomplete';
  } else {
    const hundredths = parseCents(valueText);
    if (hundredths === null) {
      discountError = 'outOfRange';
    } else if (discountType === 'percent') {
      if (hundredths > 10_000) discountError = 'outOfRange';
      // BigInt: subtotal cents x percent hundredths can pass 2^53.
      else discountCents = Number((BigInt(subtotalCents) * BigInt(hundredths) + BigInt(5000)) / BigInt(10_000));
    } else if (hundredths > subtotalCents) {
      discountError = 'outOfRange';
    } else {
      discountCents = hundredths;
    }
  }

  return {
    subtotal: formatCents(subtotalCents),
    discountAmount: formatCents(discountCents),
    deliveryFee: formatCents(feeCents),
    total: formatCents(subtotalCents - discountCents + feeCents),
    discountError,
    feeValid,
  };
}
