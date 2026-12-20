import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put: vi.fn(), delete: vi.fn() } };
});

import ManualOrderPage from './ManualOrderPage';

const envelope = <T,>(data: T, pagination?: object) => ({ data: { status: true, code: 200, message: '', data, ...(pagination ? { pagination } : {}) } });
const rejection = (status: number, body: object) => ({ isAxiosError: true, message: 'x', response: { status, data: { status: false, message: 'Server message', ...body } } });
const product = (id: number, name: string, price: string) => ({ id, name, price, requires_prescription: false, in_stock: true, is_active: true });

const CREATED = { id: 55, number: 'YP-000055' };

function setup(settings: { defaultDeliveryFee?: number } | null = null) {
  get.mockImplementation((url: string) =>
    url === '/v1/admin/catalog/products'
      ? Promise.resolve(envelope([product(300, 'Paracetamol', '12.00'), product(301, 'Panadol', '25.50')], { total: 2, per_page: 15, current_page: 1, last_page: 1 }))
      : Promise.reject(new Error(`unexpected GET ${url}`)),
  );
  return renderDashboardPage(<ManualOrderPage />, { permissions: [PERMISSIONS.ORDERS.CREATE], route: '/new', path: '/new', settings });
}

async function addProduct(search: string, name: RegExp | string) {
  fireEvent.change(screen.getByLabelText('Add a product'), { target: { value: search } });
  fireEvent.click(await screen.findByRole('button', { name }, { timeout: 3000 }));
}

function fillCustomer(over: Partial<Record<'name' | 'phone' | 'address', string>> = {}) {
  fireEvent.change(screen.getByLabelText('Customer name'), { target: { value: over.name ?? 'Mona Adel' } });
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: over.phone ?? '01001234567' } });
  fireEvent.change(screen.getByLabelText('Delivery address'), { target: { value: over.address ?? '12 Nile Street, Cairo' } });
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('ManualOrderPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    post.mockResolvedValue(envelope(CREATED));
  });

  it('creates the order and redirects to its details', async () => {
    setup();
    fillCustomer();
    await addProduct('para', /^Paracetamol/);
    fireEvent.change(screen.getByLabelText('Quantity of Paracetamol'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Percent' }));
    fireEvent.change(screen.getByLabelText('Discount percent'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { value: '15.00' } });
    fireEvent.change(screen.getByLabelText('Internal notes'), { target: { value: 'Phone order' } });
    expect(screen.getByTestId('totals-total')).toHaveTextContent('36.60');
    submit();

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/v1/admin/orders');
    expect(body).toEqual({
      name: 'Mona Adel',
      phone: '01001234567',
      address: '12 Nile Street, Cairo',
      notes: null,
      items: [{ product_id: 300, quantity: 2 }],
      discount_type: 'percent',
      discount_value: '10',
      delivery_fee: '15.00',
      admin_notes: 'Phone order',
    });
    expect(config.headers['Idempotency-Key']).toMatch(/^[\x21-\x7E]{8,100}$/);
    expect(await screen.findByTestId('elsewhere')).toBeInTheDocument();
  });

  it('leaves the delivery fee empty, shows the platform default as a hint, and omits an empty fee', async () => {
    setup({ defaultDeliveryFee: 25 });
    expect(screen.getByLabelText('Delivery fee')).toHaveValue('');
    expect(screen.getByLabelText('Delivery fee')).toHaveAttribute('placeholder', '25.00');
    expect(screen.getByText(/Leave empty to use the current default/)).toBeInTheDocument();
    fillCustomer();
    await addProduct('para', /^Paracetamol/);
    expect(screen.getByTestId('totals-delivery')).toHaveTextContent('25.00');
    submit();
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).not.toHaveProperty('delivery_fee');
    expect(post.mock.calls[0][1]).toMatchObject({ discount_type: null, discount_value: null });
  });

  it('hides the results right after a pick so a fast second click cannot add the product again', async () => {
    setup();
    await addProduct('para', /^Paracetamol/);
    expect(screen.queryByRole('button', { name: /^Paracetamol/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Quantity of Paracetamol')).toHaveValue(1);
  });

  it('offers a retry when the product search fails', async () => {
    get.mockReset();
    get.mockRejectedValueOnce(new Error('boom')).mockResolvedValue(envelope([product(300, 'Paracetamol', '12.00')], { total: 1, per_page: 15, current_page: 1, last_page: 1 }));
    renderDashboardPage(<ManualOrderPage />, { permissions: [PERMISSIONS.ORDERS.CREATE], route: '/new', path: '/new' });
    fireEvent.change(screen.getByLabelText('Add a product'), { target: { value: 'para' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }, { timeout: 3000 }));
    expect(await screen.findByRole('button', { name: /^Paracetamol/ })).toBeInTheDocument();
  });

  it('lets the quantity be emptied while typing and settles on the stored value at blur', async () => {
    setup();
    await addProduct('para', /^Paracetamol/);
    const input = screen.getByLabelText('Quantity of Paracetamol');
    fireEvent.change(input, { target: { value: '' } });
    expect(input).toHaveValue(null);
    fireEvent.change(input, { target: { value: '150' } });
    expect(input).toHaveValue(99);
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(input).toHaveValue(99);
  });

  it('validates the Egyptian mobile number and sends nothing', async () => {
    setup();
    fillCustomer({ phone: '12345' });
    await addProduct('para', /^Paracetamol/);
    submit();
    expect(await screen.findByText(/Enter a valid Egyptian mobile number/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('accepts Arabic digits and +20 and sends the normalized ASCII number', async () => {
    setup();
    fillCustomer({ phone: '٠١٠٠١٢٣٤٥٦٧' });
    await addProduct('para', /^Paracetamol/);
    submit();
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1].phone).toBe('01001234567');
  });

  it('requires a name, an address and at least one product', async () => {
    setup();
    submit();
    expect(await screen.findByText('Enter the customer name.')).toBeInTheDocument();
    expect(screen.getByText('Enter the delivery address.')).toBeInTheDocument();
    expect(screen.getByText('Add at least one product.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('blocks a discount larger than the subtotal', async () => {
    setup();
    fillCustomer();
    await addProduct('para', /^Paracetamol/);
    fireEvent.click(screen.getByRole('button', { name: 'Fixed amount' }));
    fireEvent.change(screen.getByLabelText('Discount amount'), { target: { value: '12.01' } });
    submit();
    expect(await screen.findAllByText(/The discount must be between 0/)).not.toHaveLength(0);
    expect(post).not.toHaveBeenCalled();
  });

  it('adding the same product twice raises the quantity', async () => {
    setup();
    await addProduct('para', /^Paracetamol/);
    await addProduct('para', /^Paracetamol/);
    expect(screen.getByLabelText('Quantity of Paracetamol')).toHaveValue(2);
  });

  it('reuses the Idempotency-Key on a retry of the same data and rotates it when the data changes', async () => {
    post.mockRejectedValueOnce(rejection(500, { code: 'SERVER_ERROR' })).mockRejectedValueOnce(rejection(500, { code: 'SERVER_ERROR' }));
    setup();
    fillCustomer();
    await addProduct('para', /^Paracetamol/);
    submit();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    submit();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const keyOf = (n: number) => post.mock.calls[n][2].headers['Idempotency-Key'];
    expect(keyOf(1)).toBe(keyOf(0));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Quantity of Paracetamol'), { target: { value: '3' } });
    submit();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    expect(keyOf(2)).not.toBe(keyOf(0));
  });

  it('rotates the key after a 409 even when the data is unchanged', async () => {
    post.mockRejectedValueOnce(rejection(409, { code: 'IDEMPOTENCY_CONFLICT' }));
    setup();
    fillCustomer();
    await addProduct('para', /^Paracetamol/);
    submit();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    submit();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).not.toBe(post.mock.calls[0][2].headers['Idempotency-Key']);
  });

  it('shows server field errors and flags unavailable products', async () => {
    post.mockRejectedValueOnce(rejection(422, { code: 'VALIDATION_ERROR', errors: { phone: ['Phone is taken by the server'] } }));
    setup();
    fillCustomer();
    await addProduct('para', /^Paracetamol/);
    submit();
    expect(await screen.findByText('Phone is taken by the server')).toBeInTheDocument();

    post.mockRejectedValueOnce(
      rejection(422, { code: 'PRODUCTS_UNAVAILABLE', data: { code: 'PRODUCTS_UNAVAILABLE', lines: [{ product_id: 300, reason: 'hidden' }] } }),
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    submit();
    expect(await screen.findByText('Some products are no longer available. Remove them or pick others.')).toBeInTheDocument();
    expect(screen.getByText('No longer available')).toBeInTheDocument();
  });
});
