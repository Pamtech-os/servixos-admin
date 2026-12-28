/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FC,
  type PropsWithChildren,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { restoreSession } from '@/lib/api-client';
import { storage } from '@/lib/storage';
import { authService } from '@/services/auth.service';
import { isLoginSuccess, type Admin, type LoginResult, type LoginSuccessData } from '@/types/auth';

interface AuthState {
  admin: Admin | null;
  mustChangePassword: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthContextValue extends AuthState {
  loginWithCredentials: (email: string, password: string) => Promise<LoginResult>;
  loginWithOtp: (otpToken: string, otp: string) => Promise<void>;
  loginWithTwoFactor: (challengeToken: string, code: string) => Promise<void>;
  changePassword: (current: string, next: string) => Promise<void>;
  /** Puts a freshly saved profile into the session, so the header shows the new name. */
  updateAdmin: (admin: Admin) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function applySession(data: LoginSuccessData, setState: (s: AuthState) => void) {
  storage.setAdmin(data.admin);
  setState({
    admin: data.admin,
    mustChangePassword: data.mustChangePassword,
    isAuthenticated: true,
    isLoading: false,
  });
}

const AuthProvider: FC<PropsWithChildren> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    admin: null,
    mustChangePassword: false,
    isAuthenticated: false,
    isLoading: true,
  });
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;
    const cachedAdmin = storage.getAdmin<Admin>();

    // restoreSession() is deduplicated at module level — safe against StrictMode double-effect
    restoreSession()
      .then((outcome) => {
        if (cancelled) return;
        if (outcome.ok) {
          setState({
            // The refresh returns the current profile, so a role change shows on reload.
            admin: outcome.admin ?? cachedAdmin,
            mustChangePassword: false,
            isAuthenticated: true,
            isLoading: false,
          });
        } else {
          storage.clear();
          setState({ admin: null, mustChangePassword: false, isAuthenticated: false, isLoading: false });
        }
      })
      .catch(() => {
        if (cancelled) return;
        storage.clear();
        setState({ admin: null, mustChangePassword: false, isAuthenticated: false, isLoading: false });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loginWithCredentials = useCallback(async (email: string, password: string): Promise<LoginResult> => {
    const result = await authService.login(email, password);
    // A 2FA challenge or emailed-OTP step sets no cookies, so only a full payload becomes a session.
    if (isLoginSuccess(result)) {
      applySession(result, setState);
    }
    return result;
  }, []);

  const loginWithOtp = useCallback(async (otpToken: string, otp: string) => {
    const data = await authService.verifyOtp(otpToken, otp);
    applySession(data, setState);
  }, []);

  const loginWithTwoFactor = useCallback(async (challengeToken: string, code: string) => {
    const data = await authService.verifyTwoFactor(challengeToken, code);
    applySession(data, setState);
  }, []);

  const changePassword = useCallback(async (current: string, next: string) => {
    await authService.changePassword(current, next);
    setState((s) => ({ ...s, mustChangePassword: false }));
  }, []);

  const updateAdmin = useCallback((admin: Admin) => {
    storage.setAdmin(admin);
    setState((s) => ({ ...s, admin }));
  }, []);

  const logout = useCallback(async () => {
    try { await authService.logout(); } catch { /* best-effort */ }
    storage.clear();
    // Drop every cached query (incl. 2FA status) so nothing leaks to the next admin on this browser.
    queryClient.clear();
    setState({ admin: null, mustChangePassword: false, isAuthenticated: false, isLoading: false });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, loginWithCredentials, loginWithOtp, loginWithTwoFactor, changePassword, updateAdmin, logout }),
    [state, loginWithCredentials, loginWithOtp, loginWithTwoFactor, changePassword, updateAdmin, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export { AuthProvider, useAuth };
