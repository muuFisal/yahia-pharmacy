import { describe, expect, it } from 'vitest';
import { sampleProduct } from '@/test/productFixtures';
import { EMPTY_PRODUCT, fromProduct, toFormData } from './productForm';
import { compareAtError, discountPercent, parseCents } from './pricing';

const entries = (form: FormData) => Object.fromEntries(form.entries());

describe('productForm', () => {
  it('round-trips a product and keeps money as strings', () => {
    const values = fromProduct(sampleProduct());
    expect(values.price).toBe('100.00');
    expect(values.compare_at_price).toBe('125.00');
    expect(values.category_id).toBe('3');
    expect(values.sku).toBe('P-000007');
    const sent = entries(toFormData(values, ['ar', 'en']));
    expect(sent.price).toBe('100.00');
    expect(sent.compare_at_price).toBe('125.00');
    expect(sent.category_id).toBe('3');
    expect(sent['name[en]']).toBe('Vitamin C');
    expect(sent['brand[ar]']).toBe('');
    expect(sent.dosage_form).toBe('supplements');
    expect(sent.is_new).toBe('1');
    expect(sent.is_best_seller).toBe('0');
    expect(sent).not.toHaveProperty('sku');
    expect(sent).not.toHaveProperty('image');
  });

  it('sends an empty compare_at_price so the stored one is cleared, and the image flags', () => {
    const values = { ...fromProduct(sampleProduct()), compare_at_price: '' };
    expect(entries(toFormData(values, ['ar', 'en'])).compare_at_price).toBe('');
    const removed = { ...values, image: { url: null, file: null, remove: true } };
    expect(entries(toFormData(removed, ['ar'])).remove_image).toBe('1');
    const file = new File(['x'], 'p.png', { type: 'image/png' });
    expect((entries(toFormData({ ...values, image: { url: null, file, remove: false } }, ['ar'])).image as File).name).toBe('p.png');
  });

  it('sends normalized ASCII money for Arabic-Indic and Persian digits', () => {
    const values = { ...fromProduct(sampleProduct()), price: '١٢٥٫٥٠', compare_at_price: '۲۰۰٫۵' };
    const sent = entries(toFormData(values, ['ar', 'en']));
    expect(sent.price).toBe('125.50');
    expect(sent.compare_at_price).toBe('200.5');
  });

  it('starts empty with sensible defaults', () => {
    expect(EMPTY_PRODUCT.is_active).toBe(true);
    expect(EMPTY_PRODUCT.in_stock).toBe(true);
    expect(EMPTY_PRODUCT.price).toBe('');
  });
});

describe('pricing', () => {
  it('parses decimals to integer cents without floats', () => {
    expect(parseCents('100')).toBe(10000);
    expect(parseCents('0.1')).toBe(10);
    expect(parseCents('19.99')).toBe(1999);
    expect(parseCents('1.005')).toBeNull();
    expect(parseCents('abc')).toBeNull();
    expect(parseCents('')).toBeNull();
    expect(parseCents('-1')).toBeNull();
  });

  it('parses Arabic-Indic and Persian digits and the Arabic decimal separator', () => {
    expect(parseCents('١٢٥٫٥٠')).toBe(12550);
    expect(parseCents('۱۹٫۹۹')).toBe(1999);
    expect(parseCents('٠٫١')).toBe(10);
    expect(parseCents('١٫٠٠٥')).toBeNull();
  });

  it('flags compare-at that does not exceed the price, including the equality edge', () => {
    expect(compareAtError('100.00', '100')).toBe(true);
    expect(compareAtError('100.00', '99.99')).toBe(true);
    expect(compareAtError('0.1', '0.10')).toBe(true);
    expect(compareAtError('100.00', '100.01')).toBe(false);
    expect(compareAtError('100.00', '')).toBe(false);
    expect(compareAtError('', '50')).toBe(false);
  });

  it('computes the discount percent from cents', () => {
    expect(discountPercent('80', '100')).toBe(20);
    expect(discountPercent('100', '100')).toBeNull();
    expect(discountPercent('100', '')).toBeNull();
    expect(discountPercent('66.67', '100')).toBe(33);
  });
});
