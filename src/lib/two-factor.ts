import { ApiError } from './api-client';

/** Exact server messages from the 2FA integration guide. */
export const TWO_FACTOR_MESSAGES = {
  invalidCode: 'Invalid verification code',
  challengeExpired: 'This sign-in attempt has expired or is invalid; sign in again',
  locked: 'Too many incorrect codes; wait 15 minutes before trying again',
  incorrectPassword: 'Incorrect password',
  setupExpired: 'No setup in progress or it has expired; start the setup again',
  notEnabled: 'Two-factor authentication is not enabled',
  alreadyEnabled: 'Two-factor authentication is already enabled',
  badFormat: 'Enter the 6-digit code from your authenticator app or a recovery code',
  accountNotFound: 'Account not found',
} as const;

export type TwoFactorErrorKind =
  | 'invalid-code'
  | 'challenge-expired'
  | 'locked'
  | 'rate-limited'
  | 'incorrect-password'
  | 'setup-expired'
  | 'state-changed' // not enabled / already enabled → refresh status
  | 'bad-format'
  | 'account-not-found'
  | 'unknown';

export interface ClassifiedError {
  kind: TwoFactorErrorKind;
  message: string;
}

const BY_MESSAGE: ReadonlyMap<string, TwoFactorErrorKind> = new Map([
  [TWO_FACTOR_MESSAGES.invalidCode, 'invalid-code'],
  [TWO_FACTOR_MESSAGES.challengeExpired, 'challenge-expired'],
  [TWO_FACTOR_MESSAGES.locked, 'locked'],
  [TWO_FACTOR_MESSAGES.incorrectPassword, 'incorrect-password'],
  [TWO_FACTOR_MESSAGES.setupExpired, 'setup-expired'],
  [TWO_FACTOR_MESSAGES.notEnabled, 'state-changed'],
  [TWO_FACTOR_MESSAGES.alreadyEnabled, 'state-changed'],
  [TWO_FACTOR_MESSAGES.badFormat, 'bad-format'],
  [TWO_FACTOR_MESSAGES.accountNotFound, 'account-not-found'],
]);

const RATE_LIMITED_FALLBACK = 'Too many requests. Please try again in a minute.';

/** Maps any thrown error from a 2FA route to a UI action + displayable message. */
export function classifyTwoFactorError(err: unknown, fallback = 'Something went wrong. Please try again.'): ClassifiedError {
  if (!(err instanceof ApiError)) return { kind: 'unknown', message: fallback };
  const kind = BY_MESSAGE.get(err.message);
  if (kind) return { kind, message: err.message };
  if (err.statusCode === 429) return { kind: 'rate-limited', message: err.message || RATE_LIMITED_FALLBACK };
  if (err.statusCode === 404) return { kind: 'account-not-found', message: err.message };
  return { kind: 'unknown', message: err.message || fallback };
}

// ── Code input helpers ──────────────────────────────────────────────────────

export type CodeMode = 'totp' | 'recovery';

export const TOTP_LENGTH = 6;
/** ABCDE-FGHJK → 10 chars + optional dash. */
export const RECOVERY_INPUT_MAX = 11;

const NON_DIGIT = /\D/g;
const NON_RECOVERY = /[^A-Z0-9-]/g;
const TOTP_RE = /^\d{6}$/;
const RECOVERY_RE = /^[A-Z0-9]{10}$/;

export function normalizeCodeInput(value: string, mode: CodeMode): string {
  return mode === 'totp'
    ? value.replace(NON_DIGIT, '').slice(0, TOTP_LENGTH)
    : value.toUpperCase().replace(NON_RECOVERY, '').slice(0, RECOVERY_INPUT_MAX);
}

export function isValidCode(value: string, mode: CodeMode): boolean {
  return mode === 'totp' ? TOTP_RE.test(value) : RECOVERY_RE.test(value.replace(/-/g, ''));
}

export function codeFormatError(mode: CodeMode): string {
  return mode === 'totp' ? 'Enter the 6-digit code from your authenticator app' : 'Enter a 10-character recovery code';
}
