import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import i18n from '@/lib/i18n';
import { RepeaterField } from './RepeaterField';

const Harness = ({ max = 3 }: { max?: number }) => {
  const [items, setItems] = useState<string[]>(['a', 'b']);
  return (
    <RepeaterField<string> label="Rows" items={items} onChange={setItems} maxItems={max} newItem={() => 'new'}
      renderItem={(item, _i, update) => <input aria-label={`value ${item}`} value={item} onChange={(e) => update(e.target.value)} />} />
  );
};
// `hidden: true`: while the confirm dialog is open the rows behind it are inert / aria-hidden.
const values = () => screen.getAllByRole('textbox', { hidden: true }).map((el) => (el as HTMLInputElement).value);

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

  it('shows_the_blank_rows_note_only_while_a_blank_row_exists', () => {
    const Rows = () => {
      const [items, setItems] = useState<{ label: { ar: string; en: string }; visible: boolean }[]>([
        { label: { ar: 'أ', en: 'A' }, visible: true },
      ]);
      return (
        <RepeaterField label="Rows" items={items} onChange={setItems} maxItems={5}
          newItem={() => ({ label: { ar: '', en: '' }, visible: true })}
          renderItem={(item, index, update) => (
            <input aria-label={`row ${index}`} value={item.label.en} onChange={(e) => update({ ...item, label: { ...item.label, en: e.target.value } })} />
          )} />
      );
    };
    renderWithProviders(<Rows />, { language: 'en' });
    const note = () => screen.queryByText(i18n.t('dashboard:settings.repeater.blankDropped'));
    expect(note()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Add/ }));
    expect(note()).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('row 1'), { target: { value: 'Filled' } });
    expect(note()).toBeNull();
  });
});
