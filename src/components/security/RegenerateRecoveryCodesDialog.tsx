import { useState, type FC, type FormEvent } from 'react';
import { AlertTriangle, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import ModernSpinner from '@/components/ModernSpinner';
import { toast } from '@/lib/toast';
import { classifyTwoFactorError, codeFormatError, isValidCode } from '@/lib/two-factor';
import { useRegenerateRecoveryCodes, useTwoFactorGlobalErrorHandler } from '@/hooks/useTwoFactor';
import TwoFactorCodeInput from './TwoFactorCodeInput';
import RecoveryCodesPanel from './RecoveryCodesPanel';

interface RegenerateRecoveryCodesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const RegenerateRecoveryCodesDialog: FC<RegenerateRecoveryCodesDialogProps> = ({ open, onOpenChange }) => {
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [locked, setLocked] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);

  const regenerate = useRegenerateRecoveryCodes();
  const handleGlobalError = useTwoFactorGlobalErrorHandler();

  const reset = () => {
    setCode('');
    setCodeError(undefined);
    setLocked(false);
    setCodes(null);
    setAcknowledged(false);
  };

  const close = () => { reset(); onOpenChange(false); };

  const handleOpenChange = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (regenerate.isPending) return;
    if (codes && !acknowledged) {
      toast.info("Confirm you've saved your new recovery codes before closing.");
      return;
    }
    close();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (locked) return;
    if (!isValidCode(code, 'totp')) { setCodeError(codeFormatError('totp')); return; }
    setCodeError(undefined);
    try {
      const { recoveryCodes } = await regenerate.mutateAsync(code);
      setCode('');
      setCodes(recoveryCodes);
      toast.success('New recovery codes generated');
    } catch (err) {
      const { kind, message } = classifyTwoFactorError(err, 'Could not generate new codes.');
      if (handleGlobalError(kind, message)) return close();
      if (kind === 'locked' || kind === 'rate-limited') setLocked(true);
      setCode('');
      setCodeError(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='sm:max-w-md max-h-[90vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <KeyRound className='h-5 w-5 text-primary' />
            {codes ? 'Your new recovery codes' : 'Generate new recovery codes'}
          </DialogTitle>
          <DialogDescription>
            {codes
              ? 'Your previous recovery codes no longer work.'
              : 'Use this if you’ve used up most of your codes or think someone else may have seen them.'}
          </DialogDescription>
        </DialogHeader>

        {codes ? (
          <div className='space-y-4'>
            <RecoveryCodesPanel codes={codes} acknowledged={acknowledged} onAcknowledgedChange={setAcknowledged} />
            <DialogFooter>
              <Button type='button' onClick={close} disabled={!acknowledged}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className='space-y-4' noValidate>
            <div className='flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400'>
              <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' />
              <p>All of your current recovery codes will stop working as soon as the new ones are created.</p>
            </div>
            <p className='text-sm text-muted-foreground'>
              Open your authenticator app, find the <strong className='text-foreground'>Servix OS</strong> entry and enter
              the 6-digit code it shows.
            </p>
            <TwoFactorCodeInput
              value={code}
              onChange={(v) => { setCode(v); if (!locked) setCodeError(undefined); }}
              mode='totp'
              error={codeError}
              disabled={regenerate.isPending || locked}
              autoFocus
            />
            <DialogFooter className='gap-2'>
              <Button type='button' variant='outline' onClick={() => handleOpenChange(false)} disabled={regenerate.isPending}>
                Cancel
              </Button>
              <Button type='submit' disabled={regenerate.isPending || locked} className='gap-1.5'>
                {regenerate.isPending && <ModernSpinner size='sm' />}
                Generate
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default RegenerateRecoveryCodesDialog;
