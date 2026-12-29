import type { FC } from 'react';
import { Label } from '@/components/ui/label';

interface SuspensionNoteProps {
  reason?: string;
  suspendedAt?: string;
}

/** The admin's reason for a suspension. Admins only: the user is never shown it. */
const SuspensionNote: FC<SuspensionNoteProps> = ({ reason, suspendedAt }) => {
  if (!reason && !suspendedAt) return null;
  return (
    <div className='col-span-2 rounded-md border border-destructive/30 bg-destructive/5 p-3'>
      <Label className='text-xs text-muted-foreground'>
        Suspension reason{' '}
        {suspendedAt &&
          `· ${new Date(suspendedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`}
      </Label>
      <p className='mt-1 whitespace-pre-wrap break-words text-sm'>
        {reason || 'No reason recorded (suspended before reasons were required).'}
      </p>
    </div>
  );
};

export default SuspensionNote;
