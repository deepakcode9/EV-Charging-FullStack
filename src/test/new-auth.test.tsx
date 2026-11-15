import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import LoginPage from '@/pages/LoginPage';
import SignupPage from '@/pages/SignupPage';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import AdminPanelPage from '@/pages/AdminPanelPage';

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as any;
});

describe('New Authentication System Frontend Suite', () => {
  it('1. LoginPage renders with email/mobile, password visibility toggle, and NO public admin login button', () => {
    render(
      <BrowserRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </BrowserRouter>
    );

    // Inputs check
    expect(screen.getByLabelText(/Email Address or Mobile Number/i)).toBeTruthy();
    expect(screen.getByLabelText(/^Password$/i)).toBeTruthy();

    // Toggle button exists
    const toggleBtn = screen.getByTitle(/Show password/i);
    expect(toggleBtn).toBeTruthy();

    // Password type changes on toggle
    const passwordInput = screen.getByLabelText(/^Password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    fireEvent.click(toggleBtn);
    expect(passwordInput.type).toBe('text');

    // Strict Rule: No Admin Login or Admin Signup button on public page
    expect(screen.queryByText(/Admin Login/i)).toBeNull();
    expect(screen.queryByText(/Admin Signup/i)).toBeNull();
  });

  it('2. SignupPage renders with Full Name, Email, Mobile Number, and Password visibility toggle', () => {
    render(
      <BrowserRouter>
        <AuthProvider>
          <SignupPage />
        </AuthProvider>
      </BrowserRouter>
    );

    expect(screen.getByLabelText(/Full Name/i)).toBeTruthy();
    expect(screen.getByLabelText(/Email Address/i)).toBeTruthy();
    expect(screen.getByLabelText(/Mobile Number/i)).toBeTruthy();
    expect(screen.getByLabelText(/Create Password/i)).toBeTruthy();

    // Strict Rule: No Admin Signup option
    expect(screen.queryByText(/Admin Signup/i)).toBeNull();
  });

  it('3. ForgotPasswordPage renders password reset workflow', () => {
    render(
      <BrowserRouter>
        <AuthProvider>
          <ForgotPasswordPage />
        </AuthProvider>
      </BrowserRouter>
    );

    expect(screen.getByLabelText(/Account Email Address/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Continue to Reset/i })).toBeTruthy();
  });

  it('4. AdminPanelPage renders dedicated Private Master Admin Terminal when unauthenticated', () => {
    // Clear admin from storage
    localStorage.removeItem('ev_admin_profile');

    render(
      <BrowserRouter>
        <AuthProvider>
          <AdminPanelPage />
        </AuthProvider>
      </BrowserRouter>
    );

    expect(screen.getByText(/Master Admin Console/i)).toBeTruthy();
    expect(screen.getByLabelText(/Admin ID/i)).toBeTruthy();
    expect(screen.getByLabelText(/Master Password/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Authenticate Administrator/i })).toBeTruthy();

    // Strict Rule: Admin must not register publicly
    expect(screen.queryByText(/Create Account/i)).toBeNull();
    expect(screen.queryByText(/Sign Up/i)).toBeNull();
  });
});
