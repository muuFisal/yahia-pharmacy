import { describe, expect, it } from 'vitest';
import { totalsPreview } from './totalsPreview';

const line = (unitPrice: string, quantity = 1) => ({ unitPrice, quantity });

// Vectors mirror backend/tests/Unit/OrderTotalsTest.php.
describe('totalsPreview', () => {
  it('sums exactly', () => {
    const r = totalsPreview([line('19.99', 3)], '', '', '');
    expect(r).toMatchObject({ subtotal: '59.97', discountAmount: '0.00', total: '59.97', discountError: null });
    expect(totalsPreview([line('0.10'), line('0.20')], '', '', '0.00').total).toBe('0.30');
  });

  it('no discount gives a zero amount and a zero delivery fee', () => {
    const r = totalsPreview([line('10.00', 2)], '', '', '');
    expect(r.discountAmount).toBe('0.00');
    expect(r.deliveryFee).toBe('0.00');
  });

  it('percent discounts, including 0 and 100', () => {
    const lines = [line('80.00')];
    expect(totalsPreview(lines, 'percent', '0', '').discountAmount).toBe('0.00');
    expect(totalsPreview(lines, 'percent', '12.5', '').discountAmount).toBe('10.00');
    const full = totalsPreview(lines, 'percent', '100', '15.00');
    expect(full.discountAmount).toBe('80.00');
    expect(full.total).toBe('15.00');
  });

  it('rounds a percent discount half-up', () => {
    const r = totalsPreview([line('10.05')], 'percent', '50', '');
    expect(r.discountAmount).toBe('5.03');
    expect(r.total).toBe('5.02');
    expect(totalsPreview([line('0.01')], 'percent', '50', '').discountAmount).toBe('0.01');
    expect(totalsPreview([line('0.03')], 'percent', '50', '').discountAmount).toBe('0.02');
    expect(totalsPreview([line('0.01')], 'percent', '49.99', '').discountAmount).toBe('0.00');
  });

  it('allows a fixed discount equal to the subtotal and rejects one above it', () => {
    const ok = totalsPreview([line('25.50', 2)], 'fixed', '51.00', '10.00');
    expect(ok).toMatchObject({ discountAmount: '51.00', total: '10.00', discountError: null });
    expect(totalsPreview([line('25.50', 2)], 'fixed', '51.01', '').discountError).toBe('outOfRange');
  });

  it('rejects percent above 100, negatives and malformed values', () => {
    const lines = [line('10.00')];
    expect(totalsPreview(lines, 'percent', '101', '').discountError).toBe('outOfRange');
    expect(totalsPreview(lines, 'fixed', '-1', '').discountError).toBe('outOfRange');
    for (const bad of ['1.005', '100.0000001', 'abc', '1e2', '5.', '12345678901234']) {
      expect(totalsPreview(lines, 'fixed', bad, '').discountError, bad).toBe('outOfRange');
      expect(totalsPreview(lines, 'percent', bad, '').discountError, bad).toBe('outOfRange');
    }
  });

  it('a type without a value, or a value without a type, is incomplete', () => {
    const lines = [line('10.00')];
    expect(totalsPreview(lines, 'fixed', '', '').discountError).toBe('incomplete');
    expect(totalsPreview(lines, '', '5.00', '').discountError).toBe('incomplete');
    expect(totalsPreview(lines, '', '', '').discountError).toBeNull();
  });

  it('adds the delivery fee after the discount', () => {
    const r = totalsPreview([line('100.00')], 'percent', '10', '20.00');
    expect(r).toMatchObject({ subtotal: '100.00', discountAmount: '10.00', deliveryFee: '20.00', total: '110.00' });
  });

  it('stays exact near the column cap', () => {
    expect(totalsPreview([line('9999999999.99')], '', '', '0.00').total).toBe('9999999999.99');
    const r = totalsPreview([line('99999999.99', 99)], 'fixed', '0.01', '0.01');
    expect(r.subtotal).toBe('9899999999.01');
    expect(r.total).toBe('9899999999.01');
  });

  it('flags a malformed delivery fee', () => {
    expect(totalsPreview([line('1.00')], '', '', '-5.00').feeValid).toBe(false);
    expect(totalsPreview([line('1.00')], '', '', '1.005').feeValid).toBe(false);
    expect(totalsPreview([line('1.00')], '', '', '').feeValid).toBe(true);
    expect(totalsPreview([line('1.00')], '', '', '10000.01').feeValid).toBe(false);
  });
});
