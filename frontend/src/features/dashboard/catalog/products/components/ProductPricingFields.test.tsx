import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { ProductPricingFields } from './ProductPricingFields';

const setup = (price: string, compare: string) => {
  const onChange = vi.fn();
  renderDashboardPage(
    <ProductPricingFields price={price} compareAtPrice={compare} onChange={onChange} fieldError={() => undefined} />,
    { permissions: [] },
  );
  return onChange;
};

describe('ProductPricingFields', () => {
  it('previews the discount percentage live', () => {
    setup('80.00', '100.00');
    expect(screen.getByText('Discount: 20%')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error when the original price is not above the price (equality included)', () => {
    setup('100.00', '100');
    expect(screen.getByRole('alert')).toHaveTextContent('The original price must be higher than the current price');
    expect(screen.queryByText(/^Discount:/)).not.toBeInTheDocument();
  });

  it('reports typing through onChange', () => {
    const onChange = setup('', '');
    fireEvent.change(screen.getByLabelText(/^Price/), { target: { value: '12.5' } });
    expect(onChange).toHaveBeenCalledWith('price', '12.5');
    fireEvent.change(screen.getByLabelText(/^Original price/), { target: { value: '20' } });
    expect(onChange).toHaveBeenCalledWith('compare_at_price', '20');
  });
});
