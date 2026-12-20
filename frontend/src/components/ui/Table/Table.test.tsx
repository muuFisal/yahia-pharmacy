import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from './Table';

describe('Table', () => {
  it('keys headers by position, so two columns with the same label (e.g. two empty action headers) are both kept', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderWithProviders(
      <Table>
        <TableHead columns={['Name', '', '']} />
        <tbody />
      </Table>,
    );
    expect(screen.getAllByRole('columnheader')).toHaveLength(3);
    expect(errors.mock.calls.some((call) => String(call[0]).includes('same key'))).toBe(false);
    errors.mockRestore();
  });

  it('renders semantic headers and rows', () => {
    renderWithProviders(
      <Table>
        <TableHead columns={['A', 'B']} />
        <tbody><TableRow><TableCell>x</TableCell><TableCell>y</TableCell></TableRow></tbody>
      </Table>,
    );
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.getByRole('cell', { name: 'x' })).toBeInTheDocument();
  });

  it('shows loading, error and empty states', () => {
    const { rerender } = renderWithProviders(<table><tbody><TableEmpty colSpan={2} isLoading /></tbody></table>);
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(<table><tbody><TableEmpty colSpan={2} error="boom" /></tbody></table>);
    expect(screen.getByRole('alert')).toHaveTextContent('boom');
    rerender(<table><tbody><TableEmpty colSpan={2} /></tbody></table>);
    expect(screen.getByRole('cell')).toHaveAttribute('colspan', '2');
  });
  it('keeps plain headers when no sort config is given', () => {
    renderWithProviders(<table><TableHead columns={['A']} /></table>);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader')).not.toHaveAttribute('aria-sort');
  });

  it('renders sortable headers as keyboard buttons with aria-sort', () => {
    const onSort = vi.fn();
    renderWithProviders(
      <table>
        <TableHead columns={['A', 'B', 'C']} sort={{ keys: ['a', null, 'c'], active: 'c', direction: 'desc', onSort }} />
      </table>,
    );
    const [a, b, c] = screen.getAllByRole('columnheader');
    expect(a).toHaveAttribute('aria-sort', 'none');
    expect(b).not.toHaveAttribute('aria-sort');
    expect(c).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getAllByRole('button')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /A/ }));
    expect(onSort).toHaveBeenCalledWith('a');
  });
});
