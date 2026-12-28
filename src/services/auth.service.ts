import { apiClient } from '@/lib/api-client';
import type {
  AdminAccount,
  LoginResult,
  LoginSuccessData,
  RecoveryCodesResult,
  TwoFactorSetup,
  TwoFactorStatus,
} from '@/types/auth';

export const authService = {
  login: (email: string, password: string) =>
    apiClient.post<LoginResult>('/auth/login', { email, password }, { auth: false }),

  verifyOtp: (otpToken: string, otp: string) =>
    apiClient.post<LoginSuccessData>('/auth/verify-otp', { otpToken, otp }, { auth: false }),

  // Unauthenticated: the challenge token is the credential. auth:false prevents a refresh retry on 401.
  verifyTwoFactor: (challengeToken: string, code: string) =>
    apiClient.post<LoginSuccessData>('/auth/2fa/verify', { challengeToken, code }, { auth: false }),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiClient.post<{ changed: boolean }>('/auth/change-password', {
      currentPassword,
      newPassword,
    }),

  /** The signed-in admin's own profile. */
  getProfile: () => apiClient.get<AdminAccount>('/auth/me'),

  /** Only the name can change; the email is the sign-in identity. */
  updateProfile: (input: { firstName: string; lastName: string }) =>
    apiClient.patch<AdminAccount>('/auth/me', input),

  logout: () =>
    apiClient.post<void>('/auth/logout', {}),
};

export const twoFactorService = {
  status: () => apiClient.get<TwoFactorStatus>('/auth/2fa'),

  setup: (password: string) => apiClient.post<TwoFactorSetup>('/auth/2fa/setup', { password }),

  enable: (code: string) => apiClient.post<RecoveryCodesResult>('/auth/2fa/enable', { code }),

  disable: (password: string, code: string) =>
    apiClient.post<null>('/auth/2fa/disable', { password, code }),

  regenerateRecoveryCodes: (code: string) =>
    apiClient.post<RecoveryCodesResult>('/auth/2fa/recovery-codes', { code }),
};
