import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/lib/toast';
import type { TwoFactorErrorKind } from '@/lib/two-factor';
import { twoFactorService } from '@/services/auth.service';
import type { TwoFactorStatus } from '@/types/auth';

export const TWO_FACTOR_STATUS_KEY = ['auth', '2fa', 'status'] as const;

export const useTwoFactorStatus = () =>
  useQuery({
    queryKey: TWO_FACTOR_STATUS_KEY,
    queryFn: twoFactorService.status,
    staleTime: 60_000,
    // Settings errors are 4xx with actionable messages; retrying won't help.
    retry: false,
  });

/** Setup holds a secret; never cache it, never retry. */
export const useTwoFactorSetup = () =>
  useMutation({ mutationFn: (password: string) => twoFactorService.setup(password) });

export const useEnableTwoFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => twoFactorService.enable(code),
    onSuccess: ({ recoveryCodes }) => {
      // Optimistically reflect the new state, then reconcile with the server.
      qc.setQueryData<TwoFactorStatus>(TWO_FACTOR_STATUS_KEY, {
        enabled: true,
        enabledAt: new Date().toISOString(),
        recoveryCodesRemaining: recoveryCodes.length,
      });
      void qc.invalidateQueries({ queryKey: TWO_FACTOR_STATUS_KEY });
    },
  });
};

export const useDisableTwoFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ password, code }: { password: string; code: string }) =>
      twoFactorService.disable(password, code),
    onSuccess: () => {
      qc.setQueryData<TwoFactorStatus>(TWO_FACTOR_STATUS_KEY, {
        enabled: false,
        enabledAt: null,
        recoveryCodesRemaining: 0,
      });
      void qc.invalidateQueries({ queryKey: TWO_FACTOR_STATUS_KEY });
    },
  });
};

export const useRegenerateRecoveryCodes = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => twoFactorService.regenerateRecoveryCodes(code),
    onSuccess: ({ recoveryCodes }) => {
      qc.setQueryData<TwoFactorStatus>(TWO_FACTOR_STATUS_KEY, (prev) =>
        prev ? { ...prev, recoveryCodesRemaining: recoveryCodes.length } : prev,
      );
      void qc.invalidateQueries({ queryKey: TWO_FACTOR_STATUS_KEY });
    },
  });
};

/**
 * Handles the 2FA settings errors that aren't inline-field errors:
 * state drift (already on / not on) → refresh status; deactivated account → sign out.
 * Returns true when the error was fully handled and the caller should close its dialog.
 */
export const useTwoFactorGlobalErrorHandler = () => {
  const qc = useQueryClient();
  const { logout } = useAuth();
  const navigate = useNavigate();

  return useCallback(
    (kind: TwoFactorErrorKind, message: string): boolean => {
      if (kind === 'state-changed') {
        toast.info(message);
        void qc.invalidateQueries({ queryKey: TWO_FACTOR_STATUS_KEY });
        return true;
      }
      if (kind === 'account-not-found') {
        toast.error(message);
        void logout().then(() => navigate('/login', { replace: true }));
        return true;
      }
      return false;
    },
    [qc, logout, navigate],
  );
};
