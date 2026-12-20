import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { authStorage } from '@/lib/auth/authStorage';
import { useFormPage } from '@/hooks/useFormPage';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get: vi.fn(), post, put: vi.fn(), delete: vi.fn() } };
});

import { DashboardNavbar } from './DashboardNavbar';

const Form = () => {
  const { values, setValue } = useFormPage({ initial: { name: '' } });
  return <input aria-label="name" value={values.name} onChange={(e) => setValue('name', e.target.value)} />;
};

const renderWithForm = () =>
  renderDashboardPage(<><DashboardNavbar /><Form /></>, { permissions: [], route: '/form', path: '/form' });

const logoutCalls = () => post.mock.calls.filter(([url]) => String(url).includes('logout'));

describe('DashboardNavbar logout with unsaved edits', () => {
  beforeEach(() => {
    post.mockReset();
    post.mockResolvedValue({ data: {} });
    authStorage.setAccessToken('live');
  });

  it('logs out at once (no dialog) when nothing is dirty', async () => {
    renderWithForm();
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(await screen.findByTestId('elsewhere')).toBeInTheDocument();
    expect(logoutCalls()).toHaveLength(1);
    expect(authStorage.getAccessToken()).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks first; "Stay here" keeps the session and the form', async () => {
    renderWithForm();
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay here' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(logoutCalls()).toHaveLength(0);
    expect(authStorage.getAccessToken()).toBe('live');
    expect(screen.getByLabelText('name')).toHaveValue('edited');
  });

  it('asks once; "Discard and leave" revokes the session and reaches the login page without a second dialog', async () => {
    renderWithForm();
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard and leave' }));
    expect(await screen.findByTestId('elsewhere')).toBeInTheDocument();
    expect(logoutCalls()).toHaveLength(1);
    expect(authStorage.getAccessToken()).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
