import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import type { HealthAlert } from '@/types/platform-analytics';
import { ADMIN_PERMISSIONS } from '@/types/roles';

const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '');
/** After the server turns the socket away (e.g. an expired session), try again this much later. */
const RETRY_AFTER_SERVER_DISCONNECT_MS = 60_000;

const describe = (alert: HealthAlert) =>
  [alert.summary, alert.error && `Error: ${alert.error}`, `Check: ${alert.hint}`]
    .filter(Boolean)
    .join('\n');

/**
 * Live platform health alerts for admins with the alerts permission: a toast for each
 * alert (failures stay until dismissed) and a refresh of the health views.
 * The socket signs in with the admin session cookie.
 */
export function useHealthAlerts(): void {
  const { admin, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const allowed =
    isAuthenticated && (admin?.permissions ?? []).includes(ADMIN_PERMISSIONS.HEALTH_ALERTS);

  useEffect(() => {
    if (!allowed || !API_URL) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const socket: Socket = io(`${API_URL}/admin`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on('health_alert', (alert: HealthAlert) => {
      void queryClient.invalidateQueries({ queryKey: ['platform-health'] });
      void queryClient.invalidateQueries({ queryKey: ['platform-health-events'] });
      const options = {
        id: `health-${alert.component}`,
        description: describe(alert),
        action: { label: 'View', onClick: () => navigate('/analytics') },
      };
      if (alert.kind === 'recovered' || alert.kind === 'api_restarted') {
        const show = alert.kind === 'api_restarted' ? toast.warning : toast.success;
        show(alert.title, { ...options, duration: 15_000 });
      } else if (alert.status === 'down') {
        toast.error(alert.title, { ...options, duration: Infinity });
      } else {
        toast.warning(alert.title, { ...options, duration: 30_000 });
      }
    });

    // The client does not reconnect on its own after a server-side disconnect.
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') {
        retry = setTimeout(() => socket.connect(), RETRY_AFTER_SERVER_DISCONNECT_MS);
      }
    });

    return () => {
      if (retry) clearTimeout(retry);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [allowed, queryClient, navigate]);
}
