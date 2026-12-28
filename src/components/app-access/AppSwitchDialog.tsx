import { useState, type FC } from 'react';
import { AlertTriangle, Power } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import ModernSpinner from '@/components/ModernSpinner';
import type { SwitchChange } from '@/hooks/useAppAccess';

/** Matches the API's 500-character limit on notices and notes. */
const TEXT_MAX = 500;

/** A channel or portal switch waiting for the admin to confirm it. */
export interface PendingSwitch {
  change: Extract<SwitchChange, { kind: 'channel' | 'portal' }>;
  /** e.g. "The mobile app" or "Client portal on the web app". */
  label: string;
  currentNotice: string | null;
}

interface AppSwitchDialogProps {
  pending: PendingSwitch | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: (change: SwitchChange) => void;
}

/** Shutting an app or portal down (or reopening it) affects every user, so it is confirmed here. */
const AppSwitchDialog: FC<AppSwitchDialogProps> = ({ pending, ...props }) =>
  // Keyed by the switch, so every new question starts from that switch's own notice.
  pending ? <SwitchForm key={JSON.stringify(pending.change)} pending={pending} {...props} /> : null;

const SwitchForm: FC<AppSwitchDialogProps & { pending: PendingSwitch }> = ({
  pending, loading, onCancel, onConfirm,
}) => {
  const [notice, setNotice] = useState(pending.currentNotice ?? '');
  const [note, setNote] = useState('');
  const closing = !pending.change.input.enabled;

  return (
    <Dialog open onOpenChange={(open) => !open && !loading && onCancel()}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            {closing ? <AlertTriangle className='h-5 w-5 text-amber-500' /> : <Power className='h-5 w-5 text-primary' />}
            {closing ? `Shut down: ${pending.label}?` : `Reopen: ${pending.label}?`}
          </DialogTitle>
          <DialogDescription>
            {closing
              ? 'Everyone using it is refused at once, sign-in included, until you reopen it. Nobody is signed out.'
              : 'Everyone can use it again within 15 seconds.'}
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-4'>
          {closing && (
            <div className='space-y-1.5'>
              <Label htmlFor='app-switch-notice'>Message for users (optional)</Label>
              <Textarea
                id='app-switch-notice'
                value={notice}
                maxLength={TEXT_MAX}
                placeholder='For example: We are upgrading the app. Back by 6pm UTC.'
                onChange={(e) => setNotice(e.target.value)}
              />
              <p className='text-xs text-muted-foreground'>
                Shown as written, in every language. Without one, users see a general “temporarily unavailable” message.
              </p>
            </div>
          )}
          <div className='space-y-1.5'>
            <Label htmlFor='app-switch-note'>Why (optional, kept in the history)</Label>
            <Textarea id='app-switch-note' value={note} maxLength={TEXT_MAX} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>

        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={onCancel} disabled={loading}>Cancel</Button>
          <Button
            variant={closing ? 'destructive' : 'default'}
            disabled={loading}
            className='gap-1.5'
            onClick={() =>
              onConfirm({
                ...pending.change,
                input: { ...pending.change.input, ...(closing && { notice }), note },
              })
            }
          >
            {loading && <ModernSpinner size='sm' color={closing ? 'primary-foreground' : 'primary'} />}
            {closing ? 'Shut down' : 'Reopen'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AppSwitchDialog;
