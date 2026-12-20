import type { Product } from '@/features/dashboard/catalog/products/api/products.types';

export const sampleProduct = (over: Partial<Product> = {}): Product => ({
  id: 7, sku: 'P-000007', slug: 'vitamin-c', path: '/products/vitamin-c', name: 'Vitamin C', brand: 'Acme',
  translations: {
    name: { ar: 'Vitamin C AR', en: 'Vitamin C' }, description: { ar: '', en: 'Daily' },
    active_ingredient: { ar: '', en: 'Ascorbic acid' }, brand: { ar: '', en: 'Acme' },
  },
  category: { id: 3, slug: 'vitamins', name: 'Vitamins', deleted_at: null }, category_id: 3,
  price: '100.00', compare_at_price: '125.00', discount_percent: 20, is_offer: true,
  dosage_form: { value: 'supplements', label: 'Supplements' }, target_group: { value: 'adults', label: 'Adults' },
  requires_prescription: false, in_stock: true, is_best_seller: false, is_new: true, is_active: true,
  image_url: 'https://img.test/p.jpg', images_count: 1, gallery: [{ id: 1, url: 'https://img.test/g1.jpg', sort_order: 1 }],
  created_at: null, updated_at: null, deleted_at: null, ...over,
});
