import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { PageHeader } from './PageHeader';
import { Skeleton } from '../Skeleton/Skeleton';

describe('PageHeader / Skeleton', () => {
  it('renders heading, subtitle and actions', () => {
    renderWithProviders(<PageHeader icon="group" title="T" subtitle="S" actions={<button>go</button>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'T' })).toBeInTheDocument();
    expect(screen.getByText('S')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'go' })).toBeInTheDocument();
  });

  it('skeleton is a busy status region', () => {
    renderWithProviders(<Skeleton lines={3} />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });
});
