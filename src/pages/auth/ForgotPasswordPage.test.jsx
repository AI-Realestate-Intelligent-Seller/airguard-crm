import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ForgotPasswordPage from './ForgotPasswordPage';
import { ApiRequests } from '@/service/ApiRequests';

vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: { forgotPassword: vi.fn(), verifyResetCode: vi.fn(), resetPassword: vi.fn() },
}));

function LoginProbe() {
  const { state } = useLocation();
  return <p>login page {state?.email} {state?.passwordReset ? 'reset-ok' : ''}</p>;
}

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={[{ pathname: '/forgot-password', state: { email: 'sam@airguard.test' } }]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/login" element={<LoginProbe />} />
      </Routes>
    </MemoryRouter>
  );

const apiError = (status, message) => Object.assign(new Error(message), { response: { status, data: { message } } });

describe('ForgotPasswordPage', () => {
  beforeEach(() => vi.clearAllMocks());

  test('email → code → new password → back to sign in', async () => {
    const user = userEvent.setup();
    ApiRequests.forgotPassword.mockResolvedValue({ data: { expiresInMinutes: 10, resendAfterSeconds: 30 } });
    ApiRequests.verifyResetCode.mockResolvedValue({ data: { resetToken: 'tok' } });
    ApiRequests.resetPassword
      .mockRejectedValueOnce(apiError(400, 'Your new password must be different from your current password'))
      .mockResolvedValueOnce({});
    renderPage();

    // email is prefilled from the login form
    expect(screen.getByLabelText('Email')).toHaveValue('sam@airguard.test');
    await user.click(screen.getByRole('button', { name: /send code/i }));
    expect(ApiRequests.forgotPassword).toHaveBeenCalledWith('sam@airguard.test');

    expect(await screen.findByText(/check your email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /resend code in/i })).toBeDisabled();
    await user.keyboard('123456'); // CodeInput auto-submits on the 6th digit
    expect(ApiRequests.verifyResetCode).toHaveBeenCalledWith({ email: 'sam@airguard.test', code: '123456' });

    expect(await screen.findByText(/choose a new password/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText('New password'), 'Password123');
    await user.type(screen.getByLabelText('Confirm new password'), 'Password124');
    await user.click(screen.getByRole('button', { name: /update password/i }));
    expect(screen.getByText("Passwords don't match")).toBeInTheDocument();
    expect(ApiRequests.resetPassword).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('Confirm new password'), 'Password123');
    await user.click(screen.getByRole('button', { name: /update password/i }));
    // same as the current password → shown on the field
    expect(await screen.findByText(/must be different from your current password/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText('New password'));
    await user.type(screen.getByLabelText('New password'), 'BrandNew123');
    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('Confirm new password'), 'BrandNew123');
    await user.click(screen.getByRole('button', { name: /update password/i }));
    expect(ApiRequests.resetPassword).toHaveBeenLastCalledWith({ resetToken: 'tok', password: 'BrandNew123' });

    expect(await screen.findByText(/password updated/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /back to sign in/i }));
    expect(screen.getByText(/login page sam@airguard.test reset-ok/)).toBeInTheDocument();
  });

  test('a wrong code shows the error and clears the input', async () => {
    const user = userEvent.setup();
    ApiRequests.forgotPassword.mockResolvedValue({ data: { expiresInMinutes: 10, resendAfterSeconds: 30 } });
    ApiRequests.verifyResetCode.mockRejectedValue(apiError(400, 'That code is invalid or has expired'));
    renderPage();
    await user.click(screen.getByRole('button', { name: /send code/i }));
    await screen.findByText(/check your email/i);
    await user.keyboard('999999');
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is invalid or has expired');
    await user.click(screen.getByRole('button', { name: /use a different email/i }));
    expect(screen.getByText(/forgot your password/i)).toBeInTheDocument();
  });
});
