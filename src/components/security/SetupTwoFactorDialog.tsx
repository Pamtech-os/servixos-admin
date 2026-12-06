import { useCallback, useState, type FC, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Copy, ExternalLink, KeyRound, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import ModernSpinner from '@/components/ModernSpinner';
import { toast } from '@/lib/toast';
import { classifyTwoFactorError, codeFormatError, isValidCode } from '@/lib/two-factor';
import { useEnableTwoFactor, useTwoFactorGlobalErrorHandler, useTwoFactorSetup } from '@/hooks/useTwoFactor';
import type { TwoFactorSetup } from '@/types/auth';
import PasswordField from './PasswordField';
import TwoFactorCodeInput from './TwoFactorCodeInput';
import RecoveryCodesPanel from './RecoveryCodesPanel';
import SetupStepper from './SetupStepper';
import SetupCountdown from './SetupCountdown';

interface SetupTwoFactorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = 'intro' | 'password' | 'scan' | 'verify' | 'codes';

const STEP_INDEX: Record<Step, number> = { intro: 0, password: 1, scan: 2, verify: 3, codes: 4 };

const STEP_COPY: Record<Step, { title: string; description: string }> = {
  intro: {
    title: 'Turn on two-factor authentication',
    description: 'Add a second layer of protection so only you can sign in, even if someone learns your password.',
  },
  password: {
    title: 'Confirm it’s you',
    description: 'Enter your current password before changing your security settings.',
  },
  scan: {
    title: 'Add Servix OS to your authenticator app',
    description: 'Use your phone to link your account to an authenticator app.',
  },
  verify: {
    title: 'Enter the code from your app',
    description: 'This confirms your app is set up correctly.',
  },
  codes: {
    title: 'Save your recovery codes',
    description: 'Two-factor authentication is now on. One last step.',
  },
};

const AUTH_APPS = ['Google Authenticator', 'Microsoft Authenticator', 'Authy', '1Password'] as const;

const SETUP_EXPIRED_MESSAGE = 'Your setup expired after 10 minutes. Enter your password to start again with a new QR code.';

// Only render server-provided URLs we expect, never arbitrary schemes.
const isSafeQr = (url: string) => url.startsWith('data:image/');
const isSafeOtpauth = (url: string) => url.startsWith('otpauth://');

const Instruction: FC<{ n: number; children: ReactNode }> = ({ n, children }) => (
  <li className='flex gap-3'>
    <span className='flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary'>
      {n}
    </span>
    <span className='text-sm text-muted-foreground'>{children}</span>
  </li>
);

const SetupTwoFactorDialog: FC<SetupTwoFactorDialogProps> = ({ open, onOpenChange }) => {
  const [step, setStep] = useState<Step>('intro');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string>();
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [locked, setLocked] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);

  const setupMutation = useTwoFactorSetup();
  const enableMutation = useEnableTwoFactor();
  const handleGlobalError = useTwoFactorGlobalErrorHandler();
  const busy = setupMutation.isPending || enableMutation.isPending;

  // Wipe the secret, the codes and the password whenever the dialog closes.
  const reset = () => {
    setStep('intro');
    setPassword('');
    setPasswordError(undefined);
    setSetup(null);
    setExpiresAt(0);
    setCode('');
    setCodeError(undefined);
    setLocked(false);
    setRecoveryCodes([]);
    setAcknowledged(false);
  };

  const close = () => { reset(); onOpenChange(false); };

  const handleOpenChange = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (busy) return;
    // Codes are shown exactly once: don't let the user dismiss them without confirming.
    if (step === 'codes' && !acknowledged) {
      toast.info('Save your recovery codes and tick the box before closing.');
      return;
    }
    close();
  };

  const restartSetup = useCallback((message: string) => {
    setSetup(null);
    setExpiresAt(0);
    setCode('');
    setCodeError(undefined);
    setStep('password');
    setPasswordError(message);
  }, []);

  const handleExpire = useCallback(() => restartSetup(SETUP_EXPIRED_MESSAGE), [restartSetup]);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) { setPasswordError('Enter your password to continue'); return; }
    setPasswordError(undefined);
    try {
      const data = await setupMutation.mutateAsync(password);
      setPassword('');
      setSetup(data);
      setExpiresAt(Date.now() + data.expiresIn * 1000);
      setCode('');
      setCodeError(undefined);
      setStep('scan');
    } catch (err) {
      const { kind, message } = classifyTwoFactorError(err, 'Could not start setup.');
      if (handleGlobalError(kind, message)) return close();
      setPasswordError(message);
    }
  };

  const handleCodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (locked) return;
    if (!isValidCode(code, 'totp')) { setCodeError(codeFormatError('totp')); return; }
    setCodeError(undefined);
    try {
      const { recoveryCodes: codes } = await enableMutation.mutateAsync(code);
      setSetup(null); // secret no longer needed in memory
      setCode('');
      setRecoveryCodes(codes);
      setStep('codes');
      toast.success('Two-factor authentication is on');
    } catch (err) {
      const { kind, message } = classifyTwoFactorError(err, 'Could not verify the code.');
      if (handleGlobalError(kind, message)) return close();
      if (kind === 'setup-expired') return restartSetup(SETUP_EXPIRED_MESSAGE);
      if (kind === 'locked' || kind === 'rate-limited') setLocked(true);
      setCode('');
      setCodeError(
        kind === 'invalid-code'
          ? `${message}. Make sure you’re reading the Servix OS entry and enter the code currently shown — they change every 30 seconds.`
          : message,
      );
    }
  };

  const copyKey = async () => {
    if (!setup) return;
    try {
      await navigator.clipboard.writeText(setup.manualEntryKey.replace(/\s+/g, ''));
      toast.success('Setup key copied');
    } catch {
      toast.error('Could not copy. Select the key and copy it manually.');
    }
  };

  const copy = STEP_COPY[step];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='sm:max-w-lg max-h-[92vh] overflow-y-auto'>
        <SetupStepper current={STEP_INDEX[step]} />

        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <ShieldCheck className='h-5 w-5 text-primary' />
            {copy.title}
          </DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        {step === 'intro' && (
          <div className='space-y-4'>
            <div className='grid gap-3 sm:grid-cols-3'>
              {[
                { icon: Lock, title: 'Your password', body: 'Sign in as usual.' },
                { icon: Smartphone, title: 'A code from your phone', body: 'A new 6-digit code every 30 seconds.' },
                { icon: ShieldCheck, title: 'You’re in', body: 'Nobody gets in with your password alone.' },
              ].map(({ icon: Icon, title, body }) => (
                <div key={title} className='rounded-lg border bg-muted/30 p-3'>
                  <Icon className='mb-2 h-4 w-4 text-primary' />
                  <p className='text-sm font-medium'>{title}</p>
                  <p className='text-xs text-muted-foreground'>{body}</p>
                </div>
              ))}
            </div>

            <div className='space-y-2 rounded-lg border p-4'>
              <p className='text-sm font-medium'>What you’ll need (about 2 minutes)</p>
              <ul className='space-y-1.5 text-sm text-muted-foreground'>
                <li>
                  • Your phone with an authenticator app installed. Any of these work:
                  <div className='mt-1.5 flex flex-wrap gap-1.5 pl-3'>
                    {AUTH_APPS.map((app) => (
                      <span key={app} className='rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground'>{app}</span>
                    ))}
                  </div>
                </li>
                <li>• Your current admin password.</li>
                <li>• Somewhere safe to keep 10 backup codes (a password manager or a printed copy).</li>
              </ul>
              <p className='pt-1 text-xs text-muted-foreground'>
                Don’t have an app yet? Install one from the App Store or Google Play first, then come back.
              </p>
            </div>

            <DialogFooter className='gap-2'>
              <Button type='button' variant='outline' onClick={() => handleOpenChange(false)}>Not now</Button>
              <Button type='button' className='gap-1.5' onClick={() => setStep('password')} autoFocus>
                Get started <ArrowRight className='h-4 w-4' />
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 'password' && (
          <form onSubmit={handlePasswordSubmit} className='space-y-4' noValidate>
            <PasswordField
              value={password}
              onChange={(v) => { setPassword(v); setPasswordError(undefined); }}
              error={passwordError}
              disabled={busy}
              autoFocus
            />
            <DialogFooter className='gap-2'>
              <Button type='button' variant='outline' className='gap-1.5' onClick={() => setStep('intro')} disabled={busy}>
                <ArrowLeft className='h-4 w-4' /> Back
              </Button>
              <Button type='submit' disabled={busy} className='gap-1.5'>
                {setupMutation.isPending ? <ModernSpinner size='sm' /> : <ArrowRight className='h-4 w-4' />}
                Continue
              </Button>
            </DialogFooter>
          </form>
        )}

        {step === 'scan' && setup && (
          <div className='space-y-4'>
            <ol className='space-y-2'>
              <Instruction n={1}>Open your authenticator app on your phone.</Instruction>
              <Instruction n={2}>Tap <strong className='text-foreground'>+</strong> or <strong className='text-foreground'>Add account</strong>, then choose <strong className='text-foreground'>Scan a QR code</strong>.</Instruction>
              <Instruction n={3}>Point your camera at the code below. A <strong className='text-foreground'>Servix OS</strong> entry will appear in the app.</Instruction>
            </ol>

            {isSafeQr(setup.qrCodeDataUrl) && (
              <div className='flex justify-center'>
                <img
                  src={setup.qrCodeDataUrl}
                  alt='QR code for your authenticator app'
                  className='h-44 w-44 rounded-lg border bg-white p-2'
                  draggable={false}
                />
              </div>
            )}

            <details className='group rounded-lg border px-3 py-2'>
              <summary className='cursor-pointer text-sm font-medium text-primary marker:content-none'>
                Can’t scan the QR code? Enter a key instead
              </summary>
              <div className='mt-3 space-y-2'>
                <p className='text-xs text-muted-foreground'>
                  In your app choose <strong>Enter a setup key</strong>. Use your email as the account name, paste this
                  key, and pick <strong>Time-based</strong> if asked.
                </p>
                <div className='flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2'>
                  <code className='flex-1 break-all font-mono text-sm tracking-wider select-all'>
                    {setup.manualEntryKey}
                  </code>
                  <Button type='button' variant='ghost' size='icon' className='h-8 w-8 shrink-0' onClick={() => void copyKey()} title='Copy key'>
                    <Copy className='h-4 w-4' />
                  </Button>
                </div>
              </div>
            </details>

            {isSafeOtpauth(setup.otpauthUrl) && (
              <a
                href={setup.otpauthUrl}
                className='flex items-center justify-center gap-1 text-sm text-primary hover:underline sm:hidden'
              >
                <ExternalLink className='h-3.5 w-3.5' /> On this phone? Open in authenticator app
              </a>
            )}

            <SetupCountdown expiresAt={expiresAt} onExpire={handleExpire} />

            <DialogFooter className='gap-2'>
              <Button type='button' variant='outline' onClick={() => handleOpenChange(false)}>Cancel</Button>
              <Button type='button' className='gap-1.5' onClick={() => setStep('verify')}>
                I’ve added it <ArrowRight className='h-4 w-4' />
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 'verify' && (
          <form onSubmit={handleCodeSubmit} className='space-y-4' noValidate>
            <ol className='space-y-2'>
              <Instruction n={1}>Find the <strong className='text-foreground'>Servix OS</strong> entry in your authenticator app.</Instruction>
              <Instruction n={2}>Type the 6-digit code it shows below. If it’s about to change, wait for the next one.</Instruction>
            </ol>

            <TwoFactorCodeInput
              value={code}
              onChange={(v) => { setCode(v); if (!locked) setCodeError(undefined); }}
              mode='totp'
              label='6-digit code'
              error={codeError}
              disabled={busy || locked}
              autoFocus
              size='lg'
            />

            <SetupCountdown expiresAt={expiresAt} onExpire={handleExpire} />

            <DialogFooter className='gap-2'>
              <Button type='button' variant='outline' className='gap-1.5' onClick={() => setStep('scan')} disabled={busy}>
                <ArrowLeft className='h-4 w-4' /> Back to QR code
              </Button>
              <Button type='submit' disabled={busy || locked} className='gap-1.5'>
                {enableMutation.isPending ? <ModernSpinner size='sm' /> : <ShieldCheck className='h-4 w-4' />}
                Verify &amp; turn on
              </Button>
            </DialogFooter>
          </form>
        )}

        {step === 'codes' && (
          <div className='space-y-4'>
            <div className='flex gap-3 rounded-lg border bg-muted/30 p-3'>
              <KeyRound className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
              <p className='text-sm text-muted-foreground'>
                If you ever lose or replace your phone, sign in with your password and one of these codes instead of an
                app code. Each code works only once.
              </p>
            </div>
            <RecoveryCodesPanel codes={recoveryCodes} acknowledged={acknowledged} onAcknowledgedChange={setAcknowledged} />
            <DialogFooter>
              <Button type='button' onClick={close} disabled={!acknowledged}>
                Finish
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SetupTwoFactorDialog;
