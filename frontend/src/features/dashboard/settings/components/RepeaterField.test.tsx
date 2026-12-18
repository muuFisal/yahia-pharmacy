import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { RepeaterField } from './RepeaterField';

const Harness = ({ max = 3 }: { max?: number }) => {
  const [items, setItems] = useState<string[]>(['a', 'b']);
  return (
    <RepeaterField<string> label="Rows" items={items} onChange={setItems} maxItems={max} newItem={() => 'new'}
      renderItem={(item, _i, update) => <input aria-label={`value ${item}`} value={item} onChange={(e) => update(e.target.value)} />} />
  );
};
const values = () => screen.getAllByRole('textbox').map((el) => (el as HTMLInputElement).value);

describe('RepeaterField', () => {
  it('adds_rows_and_disables_add_at_the_cap', () => {
    renderWithProviders(<Harness max={3} />, { language: 'en' });
    const add = screen.getByRole('button', { name: 'Add: Rows' });
    fireEvent.click(add);
    expect(values()).toEqual(['a', 'b', 'new']);
    expect(add).toBeDisabled();
    expect(screen.getByText('Maximum of 3 reached.')).toBeInTheDocument();
  });

  it('removes_a_row_only_after_confirming', async () => {
    renderWithProviders(<Harness />, { language: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove: Rows 1' }));
    expect(values()).toEqual(['a', 'b']);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(values()).toEqual(['b']);
  });

  it('keeps_rows_when_the_removal_is_cancelled', async () => {
    renderWithProviders(<Harness />, { language: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove: Rows 2' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(values()).toEqual(['a', 'b']);
  });

  it('moves_rows_up_and_down_and_locks_the_edges', () => {
    renderWithProviders(<Harness />, { language: 'en' });
    expect(screen.getByRole('button', { name: 'Move up: Rows 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move down: Rows 2' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Move down: Rows 1' }));
    expect(values()).toEqual(['b', 'a']);
    fireEvent.click(screen.getByRole('button', { name: 'Move up: Rows 2' }));
    expect(values()).toEqual(['a', 'b']);
  });
});
