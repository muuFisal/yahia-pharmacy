import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { FormPageShell, FormSection } from './FormPageShell';

describe('FormPageShell', () => {
  it('submits, shows sections as labelled regions and an error alert', () => {
    const onSubmit = vi.fn();
    renderWithProviders(
      <FormPageShell title="Form" backTo="/x" onSubmit={onSubmit} isSubmitting={false} error="bad">
        <FormSection title="Basics" description="d"><input aria-label="n" /></FormSection>
      </FormPageShell>,
    );
    expect(screen.getByRole('region', { name: 'Basics' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('bad');
    fireEvent.submit(screen.getByRole('button', { name: /.+/ }).closest('form')!);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows a skeleton and disables submit while loading', () => {
    renderWithProviders(
      <FormPageShell title="F" backTo="/x" onSubmit={vi.fn()} isSubmitting={false} isLoading>
        <p>content</p>
      </FormPageShell>,
    );
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('content')).toBeNull();
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
