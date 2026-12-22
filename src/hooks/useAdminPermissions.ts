import { useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export interface AdminPermissions {
  /** True while the session is being restored. */
  isLoading: boolean;
  has: (permission: string) => boolean;
}

/**
 * The signed-in admin's permissions, from their role. The API sends them with every sign-in
 * and refresh, so a role change shows after a reload. This only decides what the UI shows:
 * routes that enforce permissions check the database on every request.
 */
export const useAdminPermissions = (): AdminPermissions => {
  const { admin, isLoading } = useAuth();
  const permissions = admin?.permissions;
  // A hash set: O(1) per check, built once per profile.
  const granted = useMemo(() => new Set(permissions ?? []), [permissions]);
  const has = useCallback((permission: string) => granted.has(permission), [granted]);
  return { isLoading, has };
};
