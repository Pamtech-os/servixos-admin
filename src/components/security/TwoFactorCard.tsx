import { useEffect, useState, type FC } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, KeyRound, LifeBuoy, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useTwoFactorGlobalErrorHandler, useTwoFactorStatus } from '@/hooks/useTwoFactor';
import { classifyTwoFactorError } from '@/lib/two-factor';
import SetupTwoFactorDialog from './SetupTwoFactorDialog';
import DisableTwoFactorDialog from './DisableTwoFactorDialog';
import RegenerateRecoveryCodesDialog from './RegenerateRecoveryCodesDialog';

const LOW_RECOVERY_CODES_THRESHOLD = 3;

type OpenDialog = 'setup' | 'disable' | 'regenerate' | null;

/** Router state other screens (e.g. the reminder banner) pass to open setup straight away. */
export interface SecurityLocationState {
  openTwoFactorSetup?: boolean;
}

const HOW_IT_WORKS = [
  { title: 'Install an app', body: 'Get a free authenticator app such as Google Authenticator, Microsoft Authenticator or Authy.' },
  { title: 'Scan a QR code', body: 'We’ll show you a QR code to link the app to your Servix OS account.' },
  { title: 'Save backup codes', body: 'Keep 10 one-time recovery codes in case you lose your phone.' },
] as const;

const dateFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

const TwoFactorCard: FC = () => {
  const { data: status, isLoading, isError, error, refetch, isFetching } = useTwoFactorStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<OpenDialog>(null);

  // Arriving from the banner's "Set up now": open the wizard once status confirms 2FA is off
  // (state adjusted during render, keyed by navigation so it fires once per visit)...
  const wantsSetup = (location.state as SecurityLocationState | null)?.openTwoFactorSetup === true;
  const [handledNavKey, setHandledNavKey] = useState<string | null>(null);
  if (wantsSetup && status && handledNavKey !== location.key) {
    setHandledNavKey(location.key);
    if (!status.enabled) setDialog('setup');
  }
  // ...then clear the router state so a refresh or back-navigation doesn't reopen it.
  useEffect(() => {
    if (wantsSetup && status) navigate(location.pathname, { replace: true, state: null });
  }, [wantsSetup, status, navigate, location.pathname]);
  const handleGlobalError = useTwoFactorGlobalErrorHandler();

  // A deactivated account answers 404 "Account not found": sign out per the integration guide.
  useEffect(() => {
    if (!error) return;
    const { kind, message } = classifyTwoFactorError(error);
    if (kind === 'account-not-found') handleGlobalError(kind, message);
  }, [error, handleGlobalError]);

  const setOpen = (d: Exclude<OpenDialog, null>) => (open: boolean) => setDialog(open ? d : null);

  const enabled = status?.enabled ?? false;
  const remaining = status?.recoveryCodesRemaining ?? 0;
  const lowCodes = enabled && remaining <= LOW_RECOVERY_CODES_THRESHOLD;

  return (
    <Card>
      <CardHeader className='flex flex-row items-start justify-between gap-4 space-y-0'>
        <div className='flex gap-3'>
          <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
            <Smartphone className='h-5 w-5' />
          </div>
          <div className='space-y-1'>
            <CardTitle className='text-lg'>Two-factor authentication</CardTitle>
            <CardDescription>
              Require a code from an authenticator app (Google Authenticator, 1Password, Authy…) when you sign in.
            </CardDescription>
          </div>
        </div>
        {status && (
          <Badge
            variant='outline'
            className={enabled
              ? 'shrink-0 bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
              : 'shrink-0 bg-muted text-muted-foreground'}
          >
            {enabled ? 'On' : 'Off'}
          </Badge>
        )}
      </CardHeader>

      <CardContent className='space-y-4'>
        {isLoading ? (
          <div className='space-y-2'>
            <div className='h-4 w-1/2 animate-pulse rounded bg-muted/60' />
            <div className='h-9 w-40 animate-pulse rounded bg-muted/60' />
          </div>
        ) : isError ? (
          <div className='flex flex-wrap items-center gap-3 text-sm text-destructive'>
            <span>{classifyTwoFactorError(error, 'Could not load two-factor status.').message}</span>
            <Button size='sm' variant='outline' onClick={() => void refetch()} disabled={isFetching}>Retry</Button>
          </div>
        ) : enabled ? (
          <>
            <dl className='grid gap-3 text-sm sm:grid-cols-2'>
              {status?.enabledAt && (
                <div>
                  <dt className='text-xs text-muted-foreground'>Turned on</dt>
                  <dd className='font-medium'>{dateFmt.format(new Date(status.enabledAt))}</dd>
                </div>
              )}
              <div>
                <dt className='text-xs text-muted-foreground'>Recovery codes left</dt>
                <dd className={`font-medium ${lowCodes ? 'text-amber-600' : ''}`}>{remaining} of 10</dd>
              </div>
            </dl>

            {lowCodes && (
              <div className='flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400'>
                <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' />
                <p>
                  {remaining === 0
                    ? "You have no recovery codes left. Generate new ones so you don't get locked out."
                    : `Only ${remaining} recovery code${remaining === 1 ? '' : 's'} left. Generate a new set soon.`}
                </p>
              </div>
            )}

            <div className='flex flex-wrap gap-2'>
              <Button variant='outline' className='gap-1.5' onClick={() => setDialog('regenerate')}>
                <KeyRound className='h-4 w-4' /> New recovery codes
              </Button>
              <Button variant='outline' className='gap-1.5 text-destructive hover:text-destructive' onClick={() => setDialog('disable')}>
                <ShieldOff className='h-4 w-4' /> Turn off
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className='flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400'>
              <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' />
              <p>Your account is protected by a password only. Admins have wide access, so we strongly recommend turning this on.</p>
            </div>

            <div>
              <p className='mb-3 text-sm font-medium'>How it works</p>
              <ol className='grid gap-3 sm:grid-cols-3'>
                {HOW_IT_WORKS.map(({ title, body }, i) => (
                  <li key={title} className='rounded-lg border bg-muted/30 p-3'>
                    <span className='mb-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary'>
                      {i + 1}
                    </span>
                    <p className='text-sm font-medium'>{title}</p>
                    <p className='text-xs text-muted-foreground'>{body}</p>
                  </li>
                ))}
              </ol>
              <p className='mt-3 text-xs text-muted-foreground'>
                After that, each time you sign in you’ll enter your password and then the 6-digit code shown in your app.
                Takes about 2 minutes to set up.
              </p>
            </div>

            <Button className='gap-1.5 gradient-bg text-primary-foreground' onClick={() => setDialog('setup')}>
              <ShieldCheck className='h-4 w-4' /> Turn on two-factor authentication
            </Button>
          </>
        )}

        {enabled && (
          <div className='flex gap-2 border-t pt-4 text-xs text-muted-foreground'>
            <LifeBuoy className='mt-0.5 h-3.5 w-3.5 shrink-0' />
            <p>
              <strong className='text-foreground'>Lost your phone?</strong> Sign in with a recovery code instead of an
              app code, then turn 2FA off and on again to link your new phone. If you’ve lost both your phone and your
              recovery codes, ask the owner admin to reset your 2FA.
            </p>
          </div>
        )}
      </CardContent>

      <SetupTwoFactorDialog open={dialog === 'setup'} onOpenChange={setOpen('setup')} />
      <DisableTwoFactorDialog open={dialog === 'disable'} onOpenChange={setOpen('disable')} />
      <RegenerateRecoveryCodesDialog open={dialog === 'regenerate'} onOpenChange={setOpen('regenerate')} />
    </Card>
  );
};

export default TwoFactorCard;
