import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { authStorage } from '@/lib/auth/authStorage';
import { DashboardContext } from '@/features/dashboard/context/DashboardContext';
import type { DashboardUser } from '@/types/api';

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put } };
});

import ProfilePage from './ProfilePage';

const user: DashboardUser = {
  id: 1,
  name: 'Sara Admin',
  email: 'sara@yahia.test',
  phone: null,
  avatar_url: null,
  locale: 'ar',
  is_super_admin: false,
  roles: [],
  permissions: [],
  last_login_at: null,
};

const refreshPermissions = vi.fn().mockResolvedValue(undefined);

const setLanguage = vi.fn();

const renderPage = () =>
  renderWithProviders(
    <DashboardContext.Provider
      value={{
        isCollapsed: false,
        setIsCollapsed: () => {},
        isMobileOpen: false,
        setIsMobileOpen: () => {},
        adminProfile: user,
        userPermissions: [],
        userRoles: [],
        refreshPermissions,
      }}
    >
      <ProfilePage />
    </DashboardContext.Provider>,
    { language: 'en', setLanguage },
  );

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });

describe('ProfilePage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    put.mockReset();
    refreshPermissions.mockClear();
    setLanguage.mockClear();
    authStorage.clear();
    // Locales endpoint: fall back to the built-in ar/en list.
    get.mockRejectedValue({ isAxiosError: true, message: 'offline' });
  });

  it('saves_name_phone_and_locale_then_refreshes_the_profile', async () => {
    put.mockResolvedValue(envelope({ ...user, name: 'Sara Ali' }));
    renderPage();
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Sara Ali' } });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '01012345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(expect.stringContaining('/profile'), {
        name: 'Sara Ali',
        phone: '01012345678',
        locale: 'ar',
      }),
    );
    await waitFor(() => expect(refreshPermissions).toHaveBeenCalled());
  });

  it('switches_the_ui_language_after_saving_a_changed_locale', async () => {
    put.mockResolvedValue(envelope({ ...user, locale: 'en' }));
    const { container } = renderPage();
    fireEvent.change(container.querySelector('select[name="locale"]') as HTMLSelectElement, { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(setLanguage).toHaveBeenCalledWith('en'));
  });

  it('does_not_touch_the_ui_language_when_the_locale_is_unchanged', async () => {
    put.mockResolvedValue(envelope({ ...user, name: 'Sara Ali' }));
    renderPage();
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Sara Ali' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(refreshPermissions).toHaveBeenCalled());
    expect(setLanguage).not.toHaveBeenCalled();
  });

  it('shows_a_422_phone_error_under_the_phone_field', async () => {
    put.mockRejectedValue({
      response: { status: 422, data: { code: 'VALIDATION_ERROR', message: 'Invalid', errors: { phone: ['Phone format is invalid'] } } },
    });
    renderPage();
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Sara Z' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Phone format is invalid')).toBeInTheDocument();
  });

  it('change_password_stores_the_returned_token_in_memory_and_clears_the_form', async () => {
    authStorage.setAccessToken('old-token');
    post.mockResolvedValue(
      envelope({ access_token: 'new-token', token_type: 'Bearer', expires_in: 900, admin: user }),
    );
    renderPage();
    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'Oldpass123' } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Newpass123' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Newpass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    await waitFor(() => expect(authStorage.getAccessToken()).toBe('new-token'));
    expect(post).toHaveBeenCalledWith(expect.stringContaining('change-password'), {
      current_password: 'Oldpass123',
      password: 'Newpass123',
      password_confirmation: 'Newpass123',
    });
    await waitFor(() => expect(screen.getByLabelText('Current password')).toHaveValue(''));
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('previews_the_chosen_avatar_with_an_object_url_and_revokes_it_on_unmount', async () => {
    const create = vi.fn().mockReturnValue('blob:preview-1');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const { unmount } = renderPage();
    const file = new File(['x'], 'me.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('avatar-input'), { target: { files: [file] } });
    expect(await screen.findByAltText('Selected picture preview')).toHaveAttribute('src', 'blob:preview-1');
    unmount();
    expect(revoke).toHaveBeenCalledWith('blob:preview-1');
  });

  it('a_failed_profile_refresh_after_a_successful_upload_is_not_an_upload_error', async () => {
    Object.assign(URL, { createObjectURL: vi.fn().mockReturnValue('blob:p2'), revokeObjectURL: vi.fn() });
    post.mockResolvedValue(envelope({ avatar_url: 'http://x/a.png' }));
    refreshPermissions.mockRejectedValueOnce(new Error('refresh failed'));
    renderPage();
    const file = new File(['x'], 'me.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('avatar-input'), { target: { files: [file] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Upload picture' }));
    await waitFor(() => expect(screen.queryByAltText('Selected picture preview')).not.toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('rejects_a_non_image_file_before_uploading', async () => {
    renderPage();
    const file = new File(['x'], 'doc.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByTestId('avatar-input'), { target: { files: [file] } });
    expect(await screen.findByText('Choose a JPG, PNG or WebP image')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});
