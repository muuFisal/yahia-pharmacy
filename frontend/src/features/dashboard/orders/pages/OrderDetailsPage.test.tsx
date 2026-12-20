import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link } from 'react-router-dom';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { AdminOrder, OrderStatusValue } from '../api/orders.types';

const { get, put, post } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put, delete: vi.fn() } };
});

import OrderDetailsPage from './OrderDetailsPage';

const envelope = <T,>(data: T, pagination?: object) => ({ data: { status: true, code: 200, message: '', data, ...(pagination ? { pagination } : {}) } });
const rejection = (status: number, body: object) => ({ isAxiosError: true, message: 'x', response: { status, data: { status: false, message: 'Server message', ...body } } });

const order = (over: Partial<AdminOrder> = {}): AdminOrder => ({
  id: 9,
  number: 'YP-000009',
  status: { value: 'new', label: 'New' },
  source: 'website',
  created_by: null,
  customer: { id: 4, name: 'Mona Adel', phone: '+201001234567' },
  whatsapp_url: 'https://wa.me/201001234567',
  address: '12 Nile Street, Cairo',
  notes: 'Ring twice',
  admin_notes: null,
  items: [
    { id: 11, product_id: 101, name_display: 'Panadol', unit_price: '25.50', quantity: 2, line_total: '51.00', requires_prescription: false, product_available: true },
    { id: 12, product_id: null, name_display: 'Old Cream', unit_price: '10.00', quantity: 1, line_total: '10.00', requires_prescription: false, product_available: false },
  ],
  subtotal: '61.00',
  discount_type: null,
  discount_value: null,
  discount_amount: '0.00',
  delivery_fee: '20.00',
  total: '81.00',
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
  allowed_transitions: ['confirmed', 'cancelled'],
  created_at: '2026-12-20T22:30:00+00:00',
  updated_at: '2026-12-20T22:30:00+00:00',
  ...over,
});

const product = (id: number, name: string, price: string) => ({ id, name, price, requires_prescription: false, in_stock: true, is_active: true });
const PRODUCTS = [product(101, 'Panadol', '25.50'), product(300, 'Paracetamol', '12.00')];

const ALL = Object.values(PERMISSIONS.ORDERS);
const without = (...excluded: string[]) => ALL.filter((p) => !excluded.includes(p));

function setup(current: AdminOrder, permissions: string[] = ALL, withExitLink = false) {
  get.mockImplementation((url: string) => {
    if (url === '/v1/admin/orders/9') return Promise.resolve(envelope(current));
    if (url === '/v1/admin/catalog/products') return Promise.resolve(envelope(PRODUCTS, { total: 2, per_page: 15, current_page: 1, last_page: 1 }));
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
  const ui = withExitLink ? <><OrderDetailsPage /><Link to="/orders">exit-link</Link></> : <OrderDetailsPage />;
  return renderDashboardPage(ui, { permissions, route: '/orders/9', path: '/orders/:id', settings: { businessTimezone: 'Africa/Cairo' } });
}

const orderGets = () => get.mock.calls.filter(([url]) => url === '/v1/admin/orders/9').length;
const qty = (name: string) => screen.getByLabelText(`Quantity of ${name}`);

describe('OrderDetailsPage', () => {
  beforeEach(() => {
    get.mockReset();
    put.mockReset();
    post.mockReset();
  });

  it('shows the header, the customer link, WhatsApp, invoice and the timeline', async () => {
    setup(order({ created_by: { id: 1, name: 'Sara' }, source: 'manual' }), [...ALL, PERMISSIONS.CUSTOMERS.VIEW]);
    expect(await screen.findByRole('heading', { name: 'YP-000009' })).toBeInTheDocument();
    expect(screen.getByTestId('order-status-new')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mona Adel' })).toHaveAttribute('href', '/admin/dashboard/customers/4');
    expect(screen.getByRole('link', { name: 'Open customer WhatsApp' })).toHaveAttribute('href', 'https://wa.me/201001234567');
    expect(screen.getByRole('link', { name: 'Print invoice' })).toHaveAttribute('href', '/admin/dashboard/orders/9/invoice');
    const created = screen.getByTestId('timeline-created');
    expect(created).toHaveTextContent('By Sara');
    expect(created).toHaveTextContent(/Dec 21, 2026/);
  });

  it('does not link the customer without customers.customers.view', async () => {
    setup(order());
    await screen.findByRole('heading', { name: 'YP-000009' });
    expect(screen.queryByRole('link', { name: 'Mona Adel' })).not.toBeInTheDocument();
    expect(screen.getByText('Mona Adel')).toBeInTheDocument();
  });

  it('is editable only in "new" with the update permission', async () => {
    const view = setup(order(), ALL);
    expect(await screen.findByLabelText('Quantity of Panadol')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
    view.unmount();

    setup(order(), without(PERMISSIONS.ORDERS.UPDATE));
    await screen.findByRole('heading', { name: 'YP-000009' });
    expect(screen.queryByLabelText('Quantity of Panadol')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });

  it('renders a confirmed order read-only with its actor and no editing controls', async () => {
    setup(
      order({
        status: { value: 'confirmed', label: 'Confirmed' },
        discount_type: 'percent',
        discount_value: '10.00',
        discount_amount: '6.10',
        total: '74.90',
        allowed_transitions: ['delivered', 'cancelled'],
        timeline: { ...order().timeline, confirmed_at: '2026-12-21T09:00:00+00:00', confirmed_by: { id: 2, name: 'Omar' } },
      }),
    );
    await screen.findByTestId('order-status-confirmed');
    expect(screen.queryByLabelText('Quantity of Panadol')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Add a product')).not.toBeInTheDocument();
    expect(screen.getByText('This order can no longer be edited.')).toBeInTheDocument();
    expect(screen.getByTestId('timeline-confirmed')).toHaveTextContent('By Omar');
    expect(screen.getByTestId('totals-total')).toHaveTextContent('74.90');
    expect(screen.getByTestId('totals-discount')).toHaveTextContent('6.10');
  });

  it('shows the cancellation reason of a cancelled order', async () => {
    setup(order({ status: { value: 'cancelled', label: 'Cancelled' }, cancel_reason: 'Customer changed mind', allowed_transitions: [] }));
    expect(await screen.findByText('Customer changed mind')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument();
  });

  it('flags a line whose product is no longer available', async () => {
    setup(order());
    await screen.findByLabelText('Quantity of Panadol');
    const row = within(screen.getByTestId('order-line-item-12'));
    expect(row.getByText('No longer available')).toBeInTheDocument();
  });

  it('previews the totals while editing (cent-exact)', async () => {
    setup(order());
    fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '4' } });
    expect(screen.getByTestId('totals-subtotal')).toHaveTextContent('112.00');
    fireEvent.click(screen.getByRole('button', { name: 'Percent' }));
    fireEvent.change(screen.getByLabelText('Discount percent'), { target: { value: '12.5' } });
    expect(screen.getByTestId('totals-discount')).toHaveTextContent('14.00');
    expect(screen.getByTestId('totals-total')).toHaveTextContent('118.00');
  });

  it('saves the whole section: kept lines by order_item_id, new lines by product_id, discount as a pair', async () => {
    put.mockResolvedValue(envelope(order({ delivery_fee: '15.00' })));
    setup(order());
    fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Add a product'), { target: { value: 'para' } });
    fireEvent.click(await screen.findByRole('button', { name: /Paracetamol/ }, { timeout: 3000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Fixed amount' }));
    fireEvent.change(screen.getByLabelText('Discount amount'), { target: { value: '5.00' } });
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { value: '15.00' } });
    fireEvent.change(screen.getByLabelText('Internal notes'), { target: { value: '  call first ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledWith('/v1/admin/orders/9', {
      items: [
        { order_item_id: 11, quantity: 3 },
        { order_item_id: 12, quantity: 1 },
        { product_id: 300, quantity: 1 },
      ],
      discount_type: 'fixed',
      discount_value: '5.00',
      delivery_fee: '15.00',
      address: '12 Nile Street, Cairo',
      notes: 'Ring twice',
      admin_notes: 'call first',
    });
    expect(await screen.findByText('The order was saved')).toBeInTheDocument();
  });

  it('sends both discount fields as null when there is no discount', async () => {
    put.mockResolvedValue(envelope(order()));
    setup(order());
    fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0][1]).toMatchObject({ discount_type: null, discount_value: null });
  });

  it('adding a product that is already on the order raises its quantity instead of adding a line', async () => {
    setup(order());
    await screen.findByLabelText('Add a product');
    fireEvent.change(screen.getByLabelText('Add a product'), { target: { value: 'pana' } });
    fireEvent.click(await screen.findByRole('button', { name: /^Panadol/ }, { timeout: 3000 }));
    expect(qty('Panadol')).toHaveValue(3);
    expect(screen.getAllByLabelText(/^Quantity of /)).toHaveLength(2);
  });

  it('removing every line is blocked with a message and nothing is sent', async () => {
    setup(order());
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Panadol' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Old Cream' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Add at least one product.')).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });

  it('validates the discount on the client: out of range, and an incomplete pair', async () => {
    setup(order());
    await screen.findByLabelText('Quantity of Panadol');
    fireEvent.click(screen.getByRole('button', { name: 'Percent' }));
    fireEvent.change(screen.getByLabelText('Discount percent'), { target: { value: '101' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findAllByText('The discount must be between 0 and the subtotal (or 100 percent).')).not.toHaveLength(0);
    fireEvent.change(screen.getByLabelText('Discount percent'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findAllByText('Choose a discount type and enter its value.')).not.toHaveLength(0);
    expect(put).not.toHaveBeenCalled();
  });

  it('shows the server message of a discount_value 422', async () => {
    put.mockRejectedValue(rejection(422, { code: 'VALIDATION_ERROR', errors: { discount_value: ['Discount is larger than the subtotal'] } }));
    setup(order());
    fireEvent.click(await screen.findByRole('button', { name: 'Percent' }));
    fireEvent.change(screen.getByLabelText('Discount percent'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findAllByText('Discount is larger than the subtotal')).not.toHaveLength(0);
  });

  it('maps ORDER_NOT_EDITABLE to its message and reloads the order', async () => {
    put.mockRejectedValue(rejection(422, { code: 'ORDER_NOT_EDITABLE', data: { code: 'ORDER_NOT_EDITABLE' } }));
    setup(order());
    fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '1' } });
    const before = orderGets();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('This order can no longer be edited. It was reloaded.')).toBeInTheDocument();
    await waitFor(() => expect(orderGets()).toBeGreaterThan(before));
  });

  it('maps PRODUCTS_UNAVAILABLE to its message and flags the line', async () => {
    put.mockRejectedValue(
      rejection(422, { code: 'PRODUCTS_UNAVAILABLE', data: { code: 'PRODUCTS_UNAVAILABLE', lines: [{ product_id: 101, reason: 'out_of_stock' }] } }),
    );
    setup(order());
    fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Some products are no longer available. Remove them or pick others.')).toBeInTheDocument();
    expect(within(screen.getByTestId('order-line-item-11')).getByText('No longer available')).toBeInTheDocument();
  });

  it('rejects an emptied delivery fee on edit, but accepts an explicit 0', async () => {
    put.mockResolvedValue(envelope(order()));
    setup(order());
    fireEvent.change(await screen.findByLabelText('Delivery fee'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Enter the delivery fee (0 is allowed).')).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0][1]).toMatchObject({ delivery_fee: '0' });
  });

  it('flags a rejected product without writing the flag into the form state (no discard needed)', async () => {
    put.mockRejectedValue(rejection(422, { code: 'PRODUCTS_UNAVAILABLE', data: { code: 'PRODUCTS_UNAVAILABLE', lines: [{ product_id: 101, reason: 'hidden' }] } }));
    setup(order());
    fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Some products are no longer available. Remove them or pick others.');
    fireEvent.change(screen.getByLabelText('Quantity of Panadol'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.queryByRole('button', { name: 'Discard changes' })).not.toBeInTheDocument();
    expect(within(screen.getByTestId('order-line-item-11')).queryByText('No longer available')).not.toBeInTheDocument();
  });

  it('an emptied quantity field does not survive a discard (the click blurs the field and drops its draft)', async () => {
    const user = userEvent.setup();
    setup(order());
    const quantity = await screen.findByLabelText('Quantity of Panadol');
    const original = (quantity as HTMLInputElement).value;
    await user.clear(quantity);
    await user.type(quantity, '5');
    await user.clear(quantity);
    expect(quantity).toHaveValue(null);
    expect(quantity).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.getByLabelText('Quantity of Panadol')).toHaveValue(Number(original));
  });

  describe('unsaved order edits (leave guard + beforeunload)', () => {
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    it('asks before an in-app navigation away from a dirty edit, and "Stay here" keeps the edit', async () => {
      setup(order(), ALL, true);
      fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '4' } });
      expect(unload()).toBe(true);
      fireEvent.click(screen.getByText('exit-link'));
      expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Stay here' }));
      expect(screen.getByLabelText('Quantity of Panadol')).toHaveValue(4);
      expect(screen.queryByTestId('elsewhere')).toBeNull();
    });

    it('steps aside after a successful save: no prompt, no beforeunload', async () => {
      put.mockResolvedValue(envelope(order()));
      setup(order(), ALL, true);
      fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '4' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Save changes' })).toBeDisabled());
      expect(unload()).toBe(false);
      fireEvent.click(screen.getByText('exit-link'));
      expect(await screen.findByTestId('elsewhere')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('clears the unavailable flag after a successful save', async () => {
    put.mockRejectedValueOnce(rejection(422, { code: 'PRODUCTS_UNAVAILABLE', data: { code: 'PRODUCTS_UNAVAILABLE', lines: [{ product_id: 101, reason: 'hidden' }] } }));
    put.mockResolvedValueOnce(envelope(order()));
    setup(order());
    fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await within(screen.getByTestId('order-line-item-11')).findByText('No longer available')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Quantity of Panadol'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(within(screen.getByTestId('order-line-item-11')).queryByText('No longer available')).not.toBeInTheDocument());
  });

  describe('transitions', () => {
    const buttons = () => ['Confirm order', 'Mark as delivered', 'Cancel order'].filter((name) => screen.queryByRole('button', { name }) !== null);

    it('follows allowed_transitions and the admin permissions', async () => {
      const first = setup(order({ allowed_transitions: ['confirmed', 'cancelled'] }));
      await screen.findByLabelText('Quantity of Panadol');
      expect(buttons()).toEqual(['Confirm order', 'Cancel order']);
      first.unmount();

      const second = setup(order({ allowed_transitions: ['confirmed', 'cancelled'] }), without(PERMISSIONS.ORDERS.CANCEL));
      await screen.findByLabelText('Quantity of Panadol');
      expect(buttons()).toEqual(['Confirm order']);
      second.unmount();

      setup(order({ status: { value: 'confirmed', label: 'Confirmed' }, allowed_transitions: ['delivered', 'cancelled'] }));
      await screen.findByTestId('order-status-confirmed');
      expect(buttons()).toEqual(['Mark as delivered', 'Cancel order']);
    });

    it('shows no action for a delivered order', async () => {
      setup(order({ status: { value: 'delivered' as OrderStatusValue, label: 'Delivered' }, allowed_transitions: [] }));
      await screen.findByTestId('order-status-delivered');
      expect(buttons()).toEqual([]);
    });

    it('confirms behind a modal, then refetches the order', async () => {
      post.mockResolvedValue(envelope(order()));
      setup(order());
      fireEvent.click(await screen.findByRole('button', { name: 'Confirm order' }));
      expect(post).not.toHaveBeenCalled();
      expect(screen.getByText('Confirm this order?')).toBeInTheDocument();
      const before = orderGets();
      fireEvent.click(screen.getAllByRole('button', { name: 'Confirm order' }).at(-1) as HTMLElement);
      await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/orders/9/confirm'));
      await waitFor(() => expect(orderGets()).toBeGreaterThan(before));
    });

    it('delivers behind a modal', async () => {
      post.mockResolvedValue(envelope(order()));
      setup(order({ status: { value: 'confirmed', label: 'Confirmed' }, allowed_transitions: ['delivered', 'cancelled'] }));
      fireEvent.click(await screen.findByRole('button', { name: 'Mark as delivered' }));
      fireEvent.click(screen.getAllByRole('button', { name: 'Mark as delivered' }).at(-1) as HTMLElement);
      await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/orders/9/deliver'));
    });

    it('cancelling requires a reason', async () => {
      post.mockResolvedValue(envelope(order()));
      setup(order());
      fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
      const submit = screen.getByRole('button', { name: 'Cancel the order' });
      fireEvent.click(submit);
      expect(await screen.findByText('Please write the cancellation reason.')).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText('Cancellation reason'), { target: { value: '  Duplicate order  ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Cancel the order' }));
      await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/orders/9/cancel', { reason: 'Duplicate order' }));
    });

    it('rejects a reason over 500 characters before sending', async () => {
      setup(order());
      fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
      fireEvent.change(screen.getByLabelText('Cancellation reason'), { target: { value: 'x'.repeat(501) } });
      fireEvent.click(screen.getByRole('button', { name: 'Cancel the order' }));
      expect(await screen.findByText('The reason can be at most 500 characters.')).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
    });

    it('maps ORDER_INVALID_TRANSITION to its message and reloads', async () => {
      post.mockRejectedValue(rejection(422, { code: 'ORDER_INVALID_TRANSITION', data: { code: 'ORDER_INVALID_TRANSITION', from: 'confirmed', to: 'confirmed' } }));
      setup(order());
      fireEvent.click(await screen.findByRole('button', { name: 'Confirm order' }));
      const before = orderGets();
      fireEvent.click(screen.getAllByRole('button', { name: 'Confirm order' }).at(-1) as HTMLElement);
      expect(await screen.findByText('This status change is not allowed. The order was reloaded.')).toBeInTheDocument();
      await waitFor(() => expect(orderGets()).toBeGreaterThan(before));
    });

    it('discarding the edits re-enables the transitions and clears the errors', async () => {
      setup(order());
      fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '9' } });
      fireEvent.click(screen.getByRole('button', { name: 'Percent' }));
      fireEvent.change(screen.getByLabelText('Discount percent'), { target: { value: '101' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await screen.findAllByText(/The discount must be between 0/);
      expect(screen.getByRole('button', { name: 'Confirm order' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
      expect(screen.getByRole('button', { name: 'Confirm order' })).toBeEnabled();
      expect(qty('Panadol')).toHaveValue(2);
      expect(screen.queryByText(/The discount must be between 0/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Discard changes' })).not.toBeInTheDocument();
    });

    it('blocks transitions while an edit is unsaved', async () => {
      setup(order());
      fireEvent.change(await screen.findByLabelText('Quantity of Panadol'), { target: { value: '9' } });
      expect(screen.getByRole('button', { name: 'Confirm order' })).toBeDisabled();
      expect(screen.getByText('Save your changes first.')).toBeInTheDocument();
    });
  });
});
