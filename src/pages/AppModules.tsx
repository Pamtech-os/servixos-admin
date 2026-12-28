import { useState, type FC, type ReactNode } from 'react';
import { History, Lock, Monitor, Power, Smartphone, ToggleRight, Zap } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import ModernSpinner from '@/components/ModernSpinner';
import { PageHeader } from '@/components/shared';
import AppSwitchDialog, { type PendingSwitch } from '@/components/app-access/AppSwitchDialog';
import AppSwitchHistory from '@/components/app-access/AppSwitchHistory';
import { ApiError } from '@/lib/api-client';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useAppAccess, useSetAppSwitch, type SwitchChange } from '@/hooks/useAppAccess';
import { ADMIN_PERMISSIONS } from '@/types/roles';
import {
  APP_CHANNELS,
  CHANNEL_LABELS,
  type AppAccess,
  type AppChannel,
  type ChannelSwitch,
  type PortalSwitches,
} from '@/types/app-access';

type View = 'switches' | 'history';

const CHANNEL_ICONS: Record<AppChannel, typeof Monitor> = { web: Monitor, mobile: Smartphone };

const apiReason = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Could not update the switch. Please try again';

const NoAccess: FC = () => (
  <Card>
    <CardContent className='flex flex-col items-center gap-2 py-16 text-center'>
      <Lock className='h-8 w-8 text-muted-foreground' />
      <p className='font-medium'>Your admin role does not include app modules</p>
      <p className='max-w-md text-sm text-muted-foreground'>
        Viewing needs the “View App Modules” permission. Ask an admin to add it to your role.
      </p>
    </CardContent>
  </Card>
);

const Centered: FC<{ children: ReactNode }> = ({ children }) => (
  <div className='flex h-64 items-center justify-center'>{children}</div>
);

const ViewTab: FC<{ active: boolean; onClick: () => void; icon: typeof History; label: string }> = ({
  active, onClick, icon: Icon, label,
}) => (
  <button
    type='button'
    role='tab'
    aria-selected={active}
    onClick={onClick}
    className={cn(
      'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
      active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
    )}
  >
    <Icon className='h-4 w-4' /> {label}
  </button>
);

const StatusBadge: FC<{ on: boolean }> = ({ on }) => (
  <Badge variant={on ? 'secondary' : 'destructive'} className='shrink-0'>
    {on ? 'Open' : 'Shut down'}
  </Badge>
);

/** One app (or one portal on one app): a big switch, its state and the notice users see. */
const ChannelRow: FC<{
  channel: AppChannel;
  label: string;
  state: ChannelSwitch;
  closedAbove?: boolean;
  canManage: boolean;
  onToggle: () => void;
}> = ({ channel, label, state, closedAbove, canManage, onToggle }) => {
  const Icon = CHANNEL_ICONS[channel];
  return (
    <div className='flex items-start justify-between gap-4 rounded-lg border border-border p-4'>
      <div className='flex min-w-0 gap-3'>
        <Icon className='mt-0.5 h-5 w-5 shrink-0 text-muted-foreground' />
        <div className='min-w-0 space-y-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <p className='font-medium'>{label}</p>
            <StatusBadge on={state.enabled} />
          </div>
          {!state.enabled && state.notice && (
            <p className='break-words text-sm text-muted-foreground'>Users see: “{state.notice}”</p>
          )}
          {state.enabled && closedAbove && (
            <p className='text-sm text-amber-600 dark:text-amber-400'>
              Closed anyway: the whole {CHANNEL_LABELS[channel].toLowerCase()} is shut down.
            </p>
          )}
        </div>
      </div>
      <Switch
        checked={state.enabled}
        onCheckedChange={onToggle}
        disabled={!canManage}
        aria-label={`${label}: ${state.enabled ? 'open' : 'shut down'}`}
      />
    </div>
  );
};

const PortalCard: FC<{
  portal: PortalSwitches;
  apps: AppAccess['channels'];
  canManage: boolean;
  busyKey: string | null;
  onAsk: (pending: PendingSwitch) => void;
  onModule: (change: SwitchChange, label: string) => void;
}> = ({ portal, apps, canManage, busyKey, onAsk, onModule }) => {
  // A module is only reachable where both the app and the portal are open.
  const open = (channel: AppChannel) => apps[channel].enabled && portal.channels[channel].enabled;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{portal.name}</CardTitle>
      </CardHeader>
      <CardContent className='space-y-6'>
        <div className='grid gap-3 md:grid-cols-2'>
          {APP_CHANNELS.map((channel) => (
            <ChannelRow
              key={channel}
              channel={channel}
              label={`${portal.name} on ${CHANNEL_LABELS[channel].toLowerCase()}`}
              state={portal.channels[channel]}
              closedAbove={!apps[channel].enabled}
              canManage={canManage}
              onToggle={() =>
                onAsk({
                  change: {
                    kind: 'portal',
                    portal: portal.portal,
                    channel,
                    input: { enabled: !portal.channels[channel].enabled },
                  },
                  label: `${portal.name} on the ${CHANNEL_LABELS[channel].toLowerCase()}`,
                  currentNotice: portal.channels[channel].notice,
                })
              }
            />
          ))}
        </div>

        <div className='overflow-x-auto rounded-lg border border-border'>
          <table className='w-full text-sm'>
            <thead className='bg-muted/50 text-left text-muted-foreground'>
              <tr>
                <th className='px-4 py-2 font-medium'>Module</th>
                {APP_CHANNELS.map((channel) => (
                  <th key={channel} className='w-28 px-4 py-2 text-center font-medium'>
                    {channel === 'web' ? 'Web' : 'Mobile'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {portal.modules.map((module) => (
                <tr key={module.key} className='border-t border-border'>
                  <td className='px-4 py-3'>
                    <p className='font-medium'>{module.name}</p>
                    <p className='text-xs text-muted-foreground'>{module.description}</p>
                  </td>
                  {APP_CHANNELS.map((channel) => {
                    const on = module.channels[channel];
                    const key = `${portal.portal}:${module.key}:${channel}`;
                    return (
                      <td key={channel} className='px-4 py-3 text-center'>
                        <div className={cn('inline-flex', !open(channel) && 'opacity-50')}>
                          {busyKey === key ? (
                            <ModernSpinner size='sm' color='primary' />
                          ) : (
                            <Switch
                              checked={on}
                              disabled={!canManage || busyKey !== null}
                              title={open(channel) ? undefined : 'The app or portal is shut down on this channel'}
                              aria-label={`${module.name} on ${CHANNEL_LABELS[channel].toLowerCase()}: ${on ? 'on' : 'off'}`}
                              onCheckedChange={() =>
                                onModule(
                                  {
                                    kind: 'module',
                                    portal: portal.portal,
                                    module: module.key,
                                    input: { enabled: !on, channels: [channel] },
                                  },
                                  key,
                                )
                              }
                            />
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};

const AppModules: FC = () => {
  const permissions = useAdminPermissions();
  const canView = permissions.has(ADMIN_PERMISSIONS.MODULES_VIEW);
  const canManage = permissions.has(ADMIN_PERMISSIONS.MODULES_MANAGE);
  const { data, isLoading, isError, error } = useAppAccess(canView);
  const setSwitch = useSetAppSwitch();

  const [view, setView] = useState<View>('switches');
  const [pending, setPending] = useState<PendingSwitch | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const toggleModule = (change: SwitchChange, key: string) => {
    setBusyKey(key);
    setSwitch.mutate(change, {
      onSuccess: () => toast.success(change.input.enabled ? 'Module switched on' : 'Module switched off'),
      onError: (err) => toast.error(apiReason(err)),
      onSettled: () => setBusyKey(null),
    });
  };

  const confirmPending = (change: SwitchChange) => {
    setSwitch.mutate(change, {
      onSuccess: () => {
        toast.success(change.input.enabled ? `${pending?.label} is open again` : `${pending?.label} is shut down`);
        setPending(null);
      },
      onError: (err) => toast.error(apiReason(err)),
    });
  };

  const header = (
    <PageHeader
      title='App Modules'
      subtitle='Shut down the web or mobile app, a portal, or a single module, without a deploy'
      action={
        canView && (
          <div role='tablist' aria-label='App modules view' className='flex gap-1 rounded-lg bg-muted p-1'>
            <ViewTab active={view === 'switches'} onClick={() => setView('switches')} icon={ToggleRight} label='Switches' />
            <ViewTab active={view === 'history'} onClick={() => setView('history')} icon={History} label='Change history' />
          </div>
        )
      }
    />
  );

  if (permissions.isLoading) return <div className='space-y-6'>{header}<Centered><ModernSpinner size='md' color='primary' /></Centered></div>;
  const forbidden = !canView || (error instanceof ApiError && error.statusCode === 403);
  if (forbidden) return <div className='space-y-6'>{header}<NoAccess /></div>;

  return (
    <div className='space-y-6'>
      {header}

      {view === 'history' ? (
        <AppSwitchHistory portals={data?.portals ?? []} />
      ) : isLoading ? (
        <Centered><ModernSpinner size='md' color='primary' /></Centered>
      ) : isError || !data ? (
        <Card><CardContent className='py-12 text-center text-sm text-muted-foreground'>Could not load the app switches.</CardContent></Card>
      ) : (
        <>
          <div className='flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm'>
            <Zap className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
            <p>
              Changes reach every API server within 15 seconds and are kept in the history. A shut-down app shows
              users your notice; a module that is off is hidden from them. Nobody is signed out, background work
              (bookings, invoices, emails) keeps running, and this admin portal is never affected.
              {!canManage && ' Your role can view these switches but not change them.'}
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'><Power className='h-5 w-5' /> Apps</CardTitle>
            </CardHeader>
            <CardContent className='grid gap-3 md:grid-cols-2'>
              {APP_CHANNELS.map((channel) => (
                <ChannelRow
                  key={channel}
                  channel={channel}
                  label={`${CHANNEL_LABELS[channel]} (business and client)`}
                  state={data.channels[channel]}
                  canManage={canManage}
                  onToggle={() =>
                    setPending({
                      change: { kind: 'channel', channel, input: { enabled: !data.channels[channel].enabled } },
                      label: `The ${CHANNEL_LABELS[channel].toLowerCase()}`,
                      currentNotice: data.channels[channel].notice,
                    })
                  }
                />
              ))}
            </CardContent>
          </Card>

          {data.portals.map((portal) => (
            <PortalCard
              key={portal.portal}
              portal={portal}
              apps={data.channels}
              canManage={canManage}
              busyKey={busyKey}
              onAsk={setPending}
              onModule={toggleModule}
            />
          ))}
        </>
      )}

      <AppSwitchDialog
        pending={pending}
        loading={setSwitch.isPending && !busyKey}
        onCancel={() => setPending(null)}
        onConfirm={confirmPending}
      />
    </div>
  );
};

export default AppModules;
