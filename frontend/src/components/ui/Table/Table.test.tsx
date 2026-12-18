import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from './Table';

describe('Table', () => {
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
});
