export interface Admin {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  /** null when no role is assigned. Missing from a profile cached before the API sent it. */
  role?: { id: string; name: string } | null;
  /** The role's permissions; sent on every sign-in and refresh. */
  permissions?: string[];
}

/** The signed-in admin's own account page (GET /auth/me). */
export interface AdminAccount extends Admin {
  role: { id: string; name: string } | null;
  permissions: string[];
  lastLoginAt: string | null;
  createdAt: string | null;
}

export interface LoginSuccessData {
  accessToken: string;
  refreshToken: string;
  mustChangePassword: boolean;
  admin: Admin;
}

/** Invited admins without 2FA: emailed OTP step. */
export interface LoginOtpData {
  requiresOtp: true;
  otpToken: string;
}

export type TwoFactorMethod = 'totp' | 'recovery_code';

/** Accounts with 2FA on: authenticator-app step. No cookies are set yet. */
export interface LoginTwoFactorData {
  twoFactorRequired: true;
  challengeToken: string;
  /** Seconds until the challenge expires. */
  expiresIn: number;
  methods: TwoFactorMethod[];
}

export type LoginResult = LoginSuccessData | LoginOtpData | LoginTwoFactorData;

// Must be checked before isOtpRequired (see 2FA integration guide).
export function isTwoFactorRequired(r: LoginResult): r is LoginTwoFactorData {
  return 'twoFactorRequired' in r && r.twoFactorRequired === true;
}

export function isOtpRequired(r: LoginResult): r is LoginOtpData {
  return 'requiresOtp' in r && r.requiresOtp === true;
}

export function isLoginSuccess(r: LoginResult): r is LoginSuccessData {
  return !isTwoFactorRequired(r) && !isOtpRequired(r);
}

// ── 2FA settings ────────────────────────────────────────────────────────────

export interface TwoFactorStatus {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesRemaining: number;
}

export interface TwoFactorSetup {
  manualEntryKey: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
  /** Seconds the pending setup stays valid. */
  expiresIn: number;
}

export interface RecoveryCodesResult {
  recoveryCodes: string[];
}
