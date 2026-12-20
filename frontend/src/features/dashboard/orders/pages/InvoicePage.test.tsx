import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router-dom';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { StorefrontSettings } from '@/app/context';
import type { AdminOrder } from '../api/orders.types';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

import InvoicePage from './InvoicePage';
import { RequirePermission } from '../../guards/RequirePermission';

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: '', data } });

const order = (over: Partial<AdminOrder> = {}): AdminOrder => ({
  id: 9,
  number: 'YP-000009',
  status: { value: 'confirmed', label: 'Confirmed' },
  source: 'website',
  created_by: null,
  customer: { id: 4, name: 'Mona Adel', phone: '+201001234567' },
  whatsapp_url: 'https://wa.me/201001234567',
  address: '12 Nile Street, Cairo',
  notes: 'Ring twice',
  admin_notes: 'internal only',
  items: [
    { id: 11, product_id: 101, name_display: 'Panadol', unit_price: '25.50', quantity: 2, line_total: '51.00', requires_prescription: false, product_available: true },
    { id: 12, product_id: null, name_display: 'Old Cream', unit_price: '10.00', quantity: 1, line_total: '10.00', requires_prescription: false, product_available: false },
  ],
  subtotal: '61.00',
  discount_type: 'percent',
  discount_value: '10.00',
  discount_amount: '6.10',
  delivery_fee: '20.00',
  total: '74.90',
  cancel_reason: null,
  timeline: {
    created_at: '2026-12-20T22:30:00+00:00',
    confirmed_at: null,
    confirmed_by: null,
    delivered_at: null,
    delivered_by: null,
    cancelled_at: null,
    cancelled_by: null,
  },
  allowed_transitions: [],
  created_at: '2026-12-20T22:30:00+00:00',
  updated_at: '2026-12-20T22:30:00+00:00',
  ...over,
});

const SETTINGS: StorefrontSettings = {
  brandName: 'Test Pharmacy',
  logo: 'https://cdn.test/logo.png',
  tagline: 'Thank you for trusting us',
  contactPhones: ['01011112222', '01233334444'],
  address: '5 Market Street, Giza',
  currencyLabel: 'EGP',
  businessTimezone: 'Africa/Cairo',
};

function setup(current: AdminOrder, opts: { settings?: StorefrontSettings; language?: 'ar' | 'en'; permissions?: string[] } = {}) {
  get.mockImplementation((url: string) => {
    if (url === '/v1/admin/orders/9') return Promise.resolve(envelope(current));
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
  return renderDashboardPage(<InvoicePage />, {
    permissions: opts.permissions ?? [PERMISSIONS.ORDERS.VIEW],
    route: '/orders/9/invoice',
    path: '/orders/:id/invoice',
    settings: opts.settings ?? SETTINGS,
    language: opts.language ?? 'en',
  });
}

describe('InvoicePage', () => {
  const print = vi.fn();

  beforeEach(() => {
    get.mockReset();
    print.mockReset();
    window.print = print;
    localStorage.removeItem('invoice_size_v1');
  });

  afterEach(() => {
    document.documentElement.classList.remove('invoice-a5', 'invoice-thermal');
  });

  it('renders every order and settings field on the A5 sheet by default', async () => {
    setup(order());
    const sheet = await screen.findByTestId('invoice-a5');
    const view = within(sheet);

    expect(view.getByText('Test Pharmacy')).toBeInTheDocument();
    expect(view.getByRole('img', { name: 'Test Pharmacy' })).toHaveAttribute('src', 'https://cdn.test/logo.png');
    expect(view.getByText(/01011112222/)).toBeInTheDocument();
    expect(view.getByText(/01233334444/)).toBeInTheDocument();
    expect(view.getByText('5 Market Street, Giza')).toBeInTheDocument();
    expect(view.getByText('YP-000009')).toBeInTheDocument();
    expect(sheet).toHaveTextContent(/Dec 21, 2026/);
    expect(view.getByText('Confirmed')).toBeInTheDocument();
    expect(view.getByText('Mona Adel')).toBeInTheDocument();
    expect(view.getByText('+201001234567')).toBeInTheDocument();
    expect(view.getByText('12 Nile Street, Cairo')).toBeInTheDocument();
    expect(view.getByText('Ring twice')).toBeInTheDocument();
    expect(view.getByText('Panadol')).toBeInTheDocument();
    expect(view.getByText('Old Cream')).toBeInTheDocument();
    expect(view.getByTestId('invoice-subtotal')).toHaveTextContent('61.00 EGP');
    expect(view.getByTestId('invoice-discount')).toHaveTextContent('(10%)');
    expect(view.getByTestId('invoice-discount')).toHaveTextContent('6.10 EGP');
    expect(view.getByTestId('invoice-delivery')).toHaveTextContent('20.00 EGP');
    expect(view.getByTestId('invoice-total')).toHaveTextContent('74.90 EGP');
    expect(view.getByText('Thank you for trusting us')).toBeInTheDocument();
    expect(view.queryByText('internal only')).not.toBeInTheDocument();
    expect(document.documentElement).toHaveClass('invoice-a5');
  });

  it('hides the discount line when there is no discount and shows a fixed one without a percent', async () => {
    const { unmount } = setup(order({ discount_type: null, discount_value: null, discount_amount: '0.00', total: '81.00' }));
    await screen.findByTestId('invoice-a5');
    expect(screen.queryByTestId('invoice-discount')).not.toBeInTheDocument();
    unmount();

    setup(order({ discount_type: 'fixed', discount_value: '5.00', discount_amount: '5.00', total: '76.00' }));
    const discount = await screen.findByTestId('invoice-discount');
    expect(discount).toHaveTextContent('5.00 EGP');
    expect(discount).not.toHaveTextContent('%');
  });

  it('remembers the size choice and swaps to the thermal layout', async () => {
    const first = setup(order());
    await screen.findByTestId('invoice-a5');
    fireEvent.click(screen.getByRole('button', { name: '80 mm' }));

    const thermal = await screen.findByTestId('invoice-thermal');
    expect(screen.queryByTestId('invoice-a5')).not.toBeInTheDocument();
    expect(localStorage.getItem('invoice_size_v1')).toBe('thermal');
    expect(document.documentElement).toHaveClass('invoice-thermal');
    expect(document.documentElement).not.toHaveClass('invoice-a5');
    expect(within(thermal).getByText('Panadol')).toBeInTheDocument();
    expect(within(thermal).getByText(/2 × 25\.50 = 51\.00/)).toBeInTheDocument();
    expect(within(thermal).getByTestId('invoice-total')).toHaveTextContent('74.90 EGP');
    first.unmount();
    expect(document.documentElement).not.toHaveClass('invoice-thermal');

    setup(order());
    expect(await screen.findByTestId('invoice-thermal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '80 mm' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('falls back to A5 for an unknown stored size', async () => {
    localStorage.setItem('invoice_size_v1', 'huge');
    setup(order());
    expect(await screen.findByTestId('invoice-a5')).toBeInTheDocument();
  });

  it('prints through window.print from a control that is hidden in print', async () => {
    setup(order());
    await screen.findByTestId('invoice-a5');
    const button = screen.getByRole('button', { name: 'Print' });
    fireEvent.click(button);
    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('invoice-controls')).toHaveClass('print:hidden');
  });

  it('prints a CANCELLED watermark only for cancelled orders', async () => {
    const { unmount } = setup(order());
    await screen.findByTestId('invoice-a5');
    expect(screen.queryByTestId('invoice-watermark')).not.toBeInTheDocument();
    unmount();

    setup(order({ status: { value: 'cancelled', label: 'Cancelled' }, cancel_reason: 'Customer changed mind' }));
    const watermark = await screen.findByTestId('invoice-watermark');
    expect(watermark).toHaveTextContent('CANCELLED');
    expect(watermark).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the watermark on the thermal layout too', async () => {
    localStorage.setItem('invoice_size_v1', 'thermal');
    setup(order({ status: { value: 'cancelled', label: 'Cancelled' } }));
    expect(await screen.findByTestId('invoice-watermark')).toBeInTheDocument();
  });

  it('follows the admin language: Arabic is RTL with a localized watermark', async () => {
    setup(order({ status: { value: 'cancelled', label: 'ملغي' } }), { language: 'ar' });
    const sheet = await screen.findByTestId('invoice-a5');
    expect(sheet).toHaveAttribute('dir', 'rtl');
    expect(within(sheet).getByTestId('invoice-watermark')).toHaveTextContent('ملغي');
  });

  it('is LTR in English', async () => {
    setup(order());
    expect(await screen.findByTestId('invoice-a5')).toHaveAttribute('dir', 'ltr');
  });

  it('shows the brand name without a logo when the settings have none', async () => {
    setup(order(), { settings: { ...SETTINGS, logo: undefined } });
    const sheet = await screen.findByTestId('invoice-a5');
    expect(within(sheet).queryByRole('img')).not.toBeInTheDocument();
    expect(within(sheet).getByText('Test Pharmacy')).toBeInTheDocument();
  });

  it('leaves out contact lines and footer the settings do not provide', async () => {
    setup(order(), { settings: { brandName: 'Test Pharmacy', currencyLabel: 'EGP' } });
    const sheet = await screen.findByTestId('invoice-a5');
    expect(within(sheet).queryByTestId('invoice-contact')).not.toBeInTheDocument();
    expect(within(sheet).queryByTestId('invoice-footer')).not.toBeInTheDocument();
  });

  it('adopts one unscoped @page sheet for the size, swaps it on change and removes it on unmount, with no <style> element', async () => {
    const before = document.adoptedStyleSheets.length;
    const pageRules = () =>
      document.adoptedStyleSheets
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .map((rule) => rule.cssText)
        .filter((text) => text.startsWith('@page'));
    const styleCount = document.querySelectorAll('style').length;
    const { unmount } = setup(order());
    await screen.findByTestId('invoice-a5');
    expect(document.adoptedStyleSheets).toHaveLength(before + 1);
    expect(pageRules()).toEqual(['@page { size: a5; margin: 10mm; }']);
    // The CSP blocks runtime <style> elements (no nonce): none may be appended.
    expect(document.querySelectorAll('style')).toHaveLength(styleCount);

    fireEvent.click(screen.getByRole('button', { name: '80 mm' }));
    await screen.findByTestId('invoice-thermal');
    expect(document.adoptedStyleSheets).toHaveLength(before + 1);
    // Two lengths (80mm wide, paginating at 297mm): `80mm auto` is invalid CSS and was dropped by every parser.
    expect(pageRules()).toEqual(['@page { size: 80mm 297mm; margin: 3mm; }']);
    expect(document.querySelectorAll('style')).toHaveLength(styleCount);

    unmount();
    expect(document.adoptedStyleSheets).toHaveLength(before);
    expect(pageRules()).toEqual([]);
  });

  it('shows a skeleton while the order loads', () => {
    get.mockImplementation(() => new Promise(() => {}));
    renderDashboardPage(<InvoicePage />, { permissions: [PERMISSIONS.ORDERS.VIEW], route: '/orders/9/invoice', path: '/orders/:id/invoice', settings: SETTINGS });
    expect(screen.getByRole('status', { busy: true })).toBeInTheDocument();
    expect(screen.queryByTestId('invoice-a5')).not.toBeInTheDocument();
    expect(screen.queryByTestId('invoice-controls')).not.toBeInTheDocument();
  });

  it('shows the not-found state for a missing order', async () => {
    get.mockRejectedValue({ isAxiosError: true, message: 'x', response: { status: 404, data: { status: false, message: 'nope' } } });
    renderDashboardPage(<InvoicePage />, { permissions: [PERMISSIONS.ORDERS.VIEW], route: '/orders/9/invoice', path: '/orders/:id/invoice', settings: SETTINGS });
    expect(await screen.findByText('This order was not found')).toBeInTheDocument();
    expect(screen.queryByTestId('invoice-a5')).not.toBeInTheDocument();
  });

  it('sends an admin without orders.orders.view to /admin/dashboard/forbidden without loading the order', async () => {
    const Harness = () => {
      const { pathname } = useLocation();
      if (pathname.startsWith('/orders')) {
        return (
          <RequirePermission permission={PERMISSIONS.ORDERS.VIEW}>
            <InvoicePage />
          </RequirePermission>
        );
      }
      return <div data-testid="where">{pathname}</div>;
    };
    renderDashboardPage(<Harness />, { permissions: [PERMISSIONS.ORDERS.LIST], route: '/orders/9/invoice', path: '*', settings: SETTINGS });
    expect(await screen.findByTestId('where')).toHaveTextContent('/admin/dashboard/forbidden');
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByTestId('invoice-a5')).not.toBeInTheDocument();
  });

  it('has no hardcoded brand text in the invoice sources', () => {
    const base = join(process.cwd(), 'src/features/dashboard/orders');
    const files = ['pages/InvoicePage.tsx', 'components/InvoiceA5.tsx', 'components/InvoiceThermal.tsx', 'components/InvoiceShared.tsx', 'invoice.css'];
    for (const file of files) {
      const source = readFileSync(join(base, file), 'utf8');
      expect(source, file).not.toMatch(/yahia|يحيى|صيدلية|pharmacy/i);
    }
  });
});
