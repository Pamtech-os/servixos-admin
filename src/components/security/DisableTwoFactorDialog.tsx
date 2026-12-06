import { useState, type FC, type FormEvent } from 'react';
import { ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import ModernSpinner from '@/components/ModernSpinner';
import { toast } from '@/lib/toast';
import { classifyTwoFactorError, codeFormatError, isValidCode, type CodeMode } from '@/lib/two-factor';
import { useDisableTwoFactor, useTwoFactorGlobalErrorHandler } from '@/hooks/useTwoFactor';
import PasswordField from './PasswordField';
import TwoFactorCodeInput from './TwoFactorCodeInput';

interface DisableTwoFactorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DisableTwoFactorDialog: FC<DisableTwoFactorDialogProps> = ({ open, onOpenChange }) => {
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string>();
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<CodeMode>('totp');
  const [codeError, setCodeError] = useState<string>();
  const [locked, setLocked] = useState(false);

  const disable = useDisableTwoFactor();
  const handleGlobalError = useTwoFactorGlobalErrorHandler();

  const reset = () => {
    setPassword('');
    setPasswordError(undefined);
    setCode('');
    setMode('totp');
    setCodeError(undefined);
    setLocked(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && disable.isPending) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const pwErr = password ? undefined : 'Password is required';
    const cErr = isValidCode(code, mode) ? undefined : codeFormatError(mode);
    setPasswordError(pwErr);
    setCodeError(cErr);
    if (pwErr || cErr) return;

    try {
      await disable.mutateAsync({ password, code });
      toast.success('Two-factor authentication is off');
      reset();
      onOpenChange(false);
    } catch (err) {
      const { kind, message } = classifyTwoFactorError(err, 'Could not turn off two-factor authentication.');
      if (handleGlobalError(kind, message)) { reset(); onOpenChange(false); return; }
      if (kind === 'incorrect-password') { setPasswordError(message); return; }
      if (kind === 'locked' || kind === 'rate-limited') setLocked(true);
      setCode('');
      setCodeError(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <ShieldOff className='h-5 w-5 text-destructive' />
            Turn off two-factor authentication
          </DialogTitle>
          <DialogDescription>
            Your account will be protected by your password only, and you&apos;ll get an email confirming the change.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className='space-y-4' noValidate>
          <ol className='space-y-1 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground'>
            <li><strong className='text-foreground'>1.</strong> Enter your current password.</li>
            <li>
              <strong className='text-foreground'>2.</strong> Enter the 6-digit code from your authenticator app. Lost your
              phone? Choose <em>Use a recovery code</em> and enter one of your saved codes.
            </li>
          </ol>
          <PasswordField
            value={password}
            onChange={(v) => { setPassword(v); setPasswordError(undefined); }}
            error={passwordError}
            disabled={disable.isPending}
            autoFocus
          />
          <TwoFactorCodeInput
            value={code}
            onChange={(v) => { setCode(v); if (!locked) setCodeError(undefined); }}
            mode={mode}
            onModeChange={(m) => { setMode(m); setCode(''); if (!locked) setCodeError(undefined); }}
            error={codeError}
            disabled={disable.isPending || locked}
          />
          <DialogFooter className='gap-2'>
            <Button type='button' variant='outline' onClick={() => handleOpenChange(false)} disabled={disable.isPending}>
              Cancel
            </Button>
            <Button type='submit' variant='destructive' disabled={disable.isPending || locked} className='gap-1.5'>
              {disable.isPending && <ModernSpinner size='sm' />}
              Turn off
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DisableTwoFactorDialog;
