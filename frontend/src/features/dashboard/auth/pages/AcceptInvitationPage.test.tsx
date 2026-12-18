import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { authStorage } from '@/lib/auth/authStorage';
import { __resetSessionForTests } from '@/lib/auth/session';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { post } };
});

import AcceptInvitationPage from './AcceptInvitationPage';

const tree = (
  <Routes>
    <Route path="/admin/accept-invitation" element={<AcceptInvitationPage />} />
    <Route path="/admin/dashboard" element={<div>DASHBOARD_PAGE</div>} />
  </Routes>
);

describe('AcceptInvitationPage', () => {
  beforeEach(() => {
    post.mockReset();
    authStorage.clear();
    __resetSessionForTests();
  });

  it('prefills_the_email_from_the_query_and_signs_the_admin_in', async () => {
    post.mockResolvedValue({
      data: { status: true, code: 200, message: 'ok', data: { access_token: 'invite-tk', token_type: 'Bearer', expires_in: 900, admin: {} } },
    });
    renderWithProviders(tree, { route: '/admin/accept-invitation?email=new@yahia.test', language: 'en' });
    expect(screen.getByLabelText(/email/i)).toHaveValue('new@yahia.test');

    fireEvent.change(screen.getByLabelText(/invitation code/i), { target: { value: '654321' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Strong123' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Strong123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate account' }));

    expect(await screen.findByText('DASHBOARD_PAGE')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(expect.stringContaining('accept-invitation'), {
      email: 'new@yahia.test',
      code: '654321',
      password: 'Strong123',
      password_confirmation: 'Strong123',
    });
    expect(authStorage.getAccessToken()).toBe('invite-tk');
  });

  it('shows_field_errors_from_a_422_under_their_inputs', async () => {
    post.mockRejectedValue({
      response: {
        status: 422,
        data: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid',
          errors: { code: ['Invitation code is wrong'], password: ['Password is too weak'] },
        },
      },
    });
    renderWithProviders(tree, { route: '/admin/accept-invitation?email=new@yahia.test', language: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Activate account' }));
    expect(await screen.findByText('Invitation code is wrong')).toBeInTheDocument();
    expect(screen.getByText('Password is too weak')).toBeInTheDocument();
    expect(authStorage.getAccessToken()).toBeNull();
  });
});
