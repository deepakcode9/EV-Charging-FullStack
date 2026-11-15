import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { apiFetch, setAuthToken, getAuthToken } from '@/lib/api';

export type UserRoleType = 'user' | 'admin' | 'station_owner' | 'driver' | null;

export interface EVUser {
  id: string;
  email: string;
  role: 'driver' | 'station_owner' | 'admin' | 'user';
  role_type?: 'driver' | 'station_owner' | 'admin' | 'user';
  cpo?: string;
  full_name?: string;
  phone?: string;
  vehicle_details?: string;
  created_at?: string;
  user_metadata?: {
    full_name?: string;
    role_type?: string;
    vehicle_details?: string;
    vehicle_info?: string;
  };
  app_metadata?: {
    provider?: string;
  };
}

export interface AdminProfile {
  adminId: string;
  role: 'admin';
  name?: string;
  permissions?: string[];
  last_login_at?: string | null;
}

export interface AuthContextType {
  user: EVUser | null;
  admin: AdminProfile | null;
  session: any | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  userRole: UserRoleType;
  role: UserRoleType;
  signup: (data: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    mobile_number?: string;
    vehicle_details?: string;
  }) => Promise<{ error: Error | null; user?: EVUser; token?: string }>;
  login: (identifier: string, password: string) => Promise<{ error: Error | null; user?: EVUser; token?: string }>;
  signOut: () => Promise<void>;
  updateProfile: (data: {
    full_name?: string;
    phone?: string;
    vehicle_details?: string;
    vehicle_info?: string;
    role_type?: string;
  }) => Promise<{ error: Error | null }>;
  forgotPassword: (email: string) => Promise<{ error: Error | null; resetToken?: string }>;
  resetPassword: (token: string, newPassword: string) => Promise<{ error: Error | null }>;
  adminLogin: (adminId: string, password: string) => Promise<{ error: Error | null; admin?: AdminProfile; token?: string }>;
  adminLogout: () => Promise<void>;
}

export const DEFAULT_USER: EVUser = {
  id: 'usr-default-01',
  email: 'driver@evcharge.in',
  role: 'admin',
  role_type: 'admin',
  full_name: 'EV Charge User',
  phone: '+91 98765 43210',
  vehicle_details: 'Tata Nexon EV (Max 40.5 kWh)',
  created_at: '2026-01-01T00:00:00.000Z',
  user_metadata: {
    full_name: 'EV Charge User',
    role_type: 'admin',
    vehicle_details: 'Tata Nexon EV (Max 40.5 kWh)',
    vehicle_info: 'Tata Nexon EV (Max 40.5 kWh)',
  },
  app_metadata: {
    provider: 'email',
  },
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<EVUser | null>(() => {
    try {
      const saved = localStorage.getItem('ev_user_profile');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return null;
  });

  const [admin, setAdmin] = useState<AdminProfile | null>(() => {
    try {
      const savedAdmin = localStorage.getItem('ev_admin_profile');
      if (savedAdmin) return JSON.parse(savedAdmin);
    } catch {
      // ignore
    }
    return null;
  });

  const [session, setSession] = useState<any | null>(() => {
    const token = getAuthToken();
    try {
      const saved = localStorage.getItem('ev_user_profile');
      if (saved && token) {
        return { user: JSON.parse(saved), access_token: token };
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [loading, setLoading] = useState<boolean>(false);

  // Check and sync session on initial mount
  const checkSession = useCallback(async () => {
    // 1. Check if admin session is active
    try {
      const adminRes = await apiFetch('/api/admin/me');
      if (adminRes.ok) {
        const data = await adminRes.json();
        if (data.admin) {
          setAdmin(data.admin);
          try {
            localStorage.setItem('ev_admin_profile', JSON.stringify(data.admin));
          } catch {
            // ignore
          }
        }
      } else {
        // Clear stale local admin profile if server rejected
        if (adminRes.status === 401 || adminRes.status === 403) {
          setAdmin(null);
          localStorage.removeItem('ev_admin_profile');
        }
      }
    } catch {
      // Backend offline or unreachable
    }

    // 2. Check if user session is active
    try {
      const userRes = await apiFetch('/api/auth/me');
      if (userRes.ok) {
        const data = await userRes.json();
        if (data.user) {
          setUser(data.user);
          try {
            localStorage.setItem('ev_user_profile', JSON.stringify(data.user));
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // 1. User Signup
  const signup = async (data: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    mobile_number?: string;
    vehicle_details?: string;
  }) => {
    try {
      setLoading(true);
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: data.full_name,
          email: data.email,
          phone: data.phone || data.mobile_number,
          password: data.password,
          vehicle_details: data.vehicle_details,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Registration failed. Please try again.');
      }

      const registeredUser: EVUser = {
        ...json.user,
        role_type: json.user.role,
        user_metadata: {
          full_name: json.user.full_name,
          vehicle_details: json.user.vehicle_details,
          vehicle_info: json.user.vehicle_details,
        },
      };

      setUser(registeredUser);
      if (json.token) {
        setAuthToken(json.token);
      }
      setSession({ user: registeredUser, access_token: json.token });
      try {
        localStorage.setItem('ev_user_profile', JSON.stringify(registeredUser));
      } catch {
        // ignore
      }

      return { error: null, user: registeredUser, token: json.token };
    } catch (err: any) {
      return { error: new Error(err.message || 'Signup failed') };
    } finally {
      setLoading(false);
    }
  };

  // 2. User Login
  const login = async (identifier: string, password: string) => {
    try {
      setLoading(true);
      const res = await apiFetch('/api/auth/v2/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: identifier,
          password,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Invalid email/mobile or password.');
      }

      const loggedUser: EVUser = {
        ...json.user,
        role_type: json.user.role,
        user_metadata: {
          full_name: json.user.full_name,
          vehicle_details: json.user.vehicle_details,
          vehicle_info: json.user.vehicle_details,
        },
      };

      setUser(loggedUser);
      if (json.token) {
        setAuthToken(json.token);
      }
      setSession({ user: loggedUser, access_token: json.token });
      try {
        localStorage.setItem('ev_user_profile', JSON.stringify(loggedUser));
      } catch {
        // ignore
      }

      return { error: null, user: loggedUser, token: json.token };
    } catch (err: any) {
      return { error: new Error(err.message || 'Login failed') };
    } finally {
      setLoading(false);
    }
  };

  // 3. User Sign Out
  const signOut = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      setAuthToken(null);
      setUser(null);
      setSession(null);
      try {
        localStorage.removeItem('ev_user_profile');
        localStorage.removeItem('ev_auth_token');
      } catch {
        // ignore
      }
    }
  };

  // 4. Update Profile
  const updateProfile = async (data: {
    full_name?: string;
    phone?: string;
    vehicle_details?: string;
    vehicle_info?: string;
    role_type?: string;
  }) => {
    if (!user) return { error: new Error('User not authenticated') };

    try {
      const updatedUser: EVUser = {
        ...user,
        full_name: data.full_name ?? user.full_name,
        phone: data.phone ?? user.phone,
        vehicle_details: data.vehicle_details ?? data.vehicle_info ?? user.vehicle_details,
        user_metadata: {
          ...user.user_metadata,
          full_name: data.full_name ?? user.user_metadata?.full_name,
          vehicle_details: data.vehicle_details ?? data.vehicle_info ?? user.user_metadata?.vehicle_details,
          vehicle_info: data.vehicle_info ?? data.vehicle_details ?? user.user_metadata?.vehicle_info,
        },
      };

      setUser(updatedUser);
      try {
        localStorage.setItem('ev_user_profile', JSON.stringify(updatedUser));
      } catch {
        // ignore
      }

      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: updatedUser.full_name,
          phone: updatedUser.phone,
          vehicle_details: updatedUser.vehicle_details,
        }),
      });

      return { error: null };
    } catch (err: any) {
      return { error: new Error(err.message || 'Failed to update profile') };
    }
  };

  // 5. Forgot Password Request
  const forgotPassword = async (email: string) => {
    try {
      setLoading(true);
      const res = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to request password reset.');
      }

      return { error: null, resetToken: json.resetToken };
    } catch (err: any) {
      return { error: new Error(err.message || 'Forgot password request failed') };
    } finally {
      setLoading(false);
    }
  };

  // 6. Reset Password Confirmation
  const resetPassword = async (token: string, newPassword: string) => {
    try {
      setLoading(true);
      const res = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          new_password: newPassword,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to reset password.');
      }

      if (json.token) {
        setAuthToken(json.token);
      }
      if (json.user) {
        setUser(json.user);
      }

      return { error: null };
    } catch (err: any) {
      return { error: new Error(err.message || 'Reset password failed') };
    } finally {
      setLoading(false);
    }
  };

  // 7. Master Admin Login (Private route /admin-panel)
  const adminLogin = async (adminId: string, password: string) => {
    try {
      setLoading(true);
      const res = await apiFetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminId,
          password,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Invalid Administrator credentials.');
      }

      setAdmin(json.admin);
      if (json.token) {
        setAuthToken(json.token);
      }
      try {
        localStorage.setItem('ev_admin_profile', JSON.stringify(json.admin));
      } catch {
        // ignore
      }

      return { error: null, admin: json.admin, token: json.token };
    } catch (err: any) {
      return { error: new Error(err.message || 'Admin login failed') };
    } finally {
      setLoading(false);
    }
  };

  // 8. Master Admin Logout
  const adminLogout = async () => {
    try {
      await apiFetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      setAdmin(null);
      try {
        localStorage.removeItem('ev_admin_profile');
      } catch {
        // ignore
      }
    }
  };

  const isAdmin = admin !== null;
  const isAuthenticated = user !== null || admin !== null;
  const userRole: UserRoleType = isAdmin ? 'admin' : (user?.role as UserRoleType) || 'user';

  return (
    <AuthContext.Provider
      value={{
        user,
        admin,
        session,
        loading,
        isAuthenticated,
        isAdmin,
        userRole,
        role: userRole,
        signup,
        login,
        signOut,
        updateProfile,
        forgotPassword,
        resetPassword,
        adminLogin,
        adminLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
