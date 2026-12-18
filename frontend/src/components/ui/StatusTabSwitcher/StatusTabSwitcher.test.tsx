import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { StatusTabSwitcher } from './StatusTabSwitcher';

describe('StatusTabSwitcher', () => {
  it('marks the selected tab and emits the other value', () => {
    const onChange = vi.fn();
    renderWithProviders(<StatusTabSwitcher value="active" onChange={onChange} trashedCount={3} />);
    const tabs = screen.getAllByRole('tab');
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
    expect(tabs[1]).toHaveTextContent('3');
    fireEvent.click(tabs[1]);
    expect(onChange).toHaveBeenCalledWith('trashed');
  });

  it('supports roving tabindex and direction-aware arrow keys', () => {
    const onChange = vi.fn();
    renderWithProviders(<StatusTabSwitcher value="active" onChange={onChange} />, { language: 'ar' });
    const [active, trashed] = screen.getAllByRole('tab');
    expect(active).toHaveAttribute('tabindex', '0');
    expect(trashed).toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(active, { key: 'ArrowLeft' }); // RTL: left = next
    expect(onChange).toHaveBeenLastCalledWith('trashed');
    fireEvent.keyDown(active, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith('trashed');
    fireEvent.keyDown(trashed, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith('active');
  });

  it('uses ArrowRight as next in LTR', () => {
    const onChange = vi.fn();
    renderWithProviders(<StatusTabSwitcher value="active" onChange={onChange} />, { language: 'en' });
    fireEvent.keyDown(screen.getAllByRole('tab')[0], { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('trashed');
  });
});
