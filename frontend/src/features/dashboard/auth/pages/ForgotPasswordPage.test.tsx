import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { ApiError } from '@/lib/api/errors';

const { forgotPassword, forgotVerifyOtp, forgotResendOtp, resetPassword } = vi.hoisted(() => ({
  forgotPassword: vi.fn(),
  forgotVerifyOtp: vi.fn(),
  forgotResendOtp: vi.fn(),
  resetPassword: vi.fn(),
}));

vi.mock('@/services/dashboard-auth.service', () => ({
  DashboardAuthService: { forgotPassword, forgotVerifyOtp, forgotResendOtp, resetPassword },
}));

import ForgotPasswordPage from './ForgotPasswordPage';

const tree = (
  <Routes>
    <Route path="/admin/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/admin/login" element={<div>LOGIN_PAGE</div>} />
  </Routes>
);

const render = () => renderWithProviders(tree, { route: '/admin/forgot-password', language: 'en' });
const field = (label: RegExp) => screen.getByLabelText(label);

async function reachCodeStep() {
  forgotPassword.mockResolvedValue('ok');
  render();
  fireEvent.change(field(/email/i), { target: { value: 'admin@yahia.test' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
  await screen.findByText(/admin@yahia.test/);
}

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    forgotPassword.mockReset();
    forgotVerifyOtp.mockReset();
    forgotResendOtp.mockReset();
    resetPassword.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('walks_email_code_and_new_password_then_lands_on_login', async () => {
    forgotVerifyOtp.mockResolvedValue('reset-token-1');
    resetPassword.mockResolvedValue('done');
    await reachCodeStep();
    expect(forgotPassword).toHaveBeenCalledWith('admin@yahia.test');

    fireEvent.change(field(/verification code/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify code' }));
    await screen.findByText('Choose a new password');
    expect(forgotVerifyOtp).toHaveBeenCalledWith('admin@yahia.test', '123456');

    fireEvent.change(screen.getAllByLabelText(/password/i)[0], { target: { value: 'Newpass123' } });
    fireEvent.change(screen.getAllByLabelText(/password/i)[1], { target: { value: 'Newpass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));

    expect(await screen.findByText('LOGIN_PAGE')).toBeInTheDocument();
    expect(resetPassword).toHaveBeenCalledWith({
      email: 'admin@yahia.test',
      reset_token: 'reset-token-1',
      password: 'Newpass123',
      password_confirmation: 'Newpass123',
    });
  });

  it('disables_resend_for_60_seconds_then_enables_it_and_restarts_the_countdown', async () => {
    forgotResendOtp.mockResolvedValue('ok');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await reachCodeStep();

    const resend = () => screen.getByRole('button', { name: /resend/i });
    expect(resend()).toBeDisabled();
    expect(resend()).toHaveTextContent('60');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(resend()).toBeEnabled();

    fireEvent.click(resend());
    await waitFor(() => expect(forgotResendOtp).toHaveBeenCalledWith('admin@yahia.test'));
    await waitFor(() => expect(resend()).toBeDisabled());
    expect(resend()).toHaveTextContent('60');
  });

  it('shows_the_server_422_error_under_the_code_field', async () => {
    forgotVerifyOtp.mockRejectedValue(
      new ApiError('Invalid', 422, 'VALIDATION_ERROR', { code: ['The code is invalid or expired'] }),
    );
    await reachCodeStep();
    fireEvent.change(field(/verification code/i), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify code' }));
    expect(await screen.findByText('The code is invalid or expired')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows_the_remaining_seconds_on_a_429_and_arms_the_resend_countdown', async () => {
    forgotResendOtp.mockRejectedValue(new ApiError('slow', 429, 'TOO_MANY_REQUESTS', {}, 45));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await reachCodeStep();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    fireEvent.click(screen.getByRole('button', { name: /resend/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('45 seconds');
    expect(screen.getByRole('button', { name: /resend/i })).toBeDisabled();
  });
});
