import type { FC, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import ModernSpinner from '@/components/ModernSpinner';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

/** A required text box in the dialog, e.g. the reason for a suspension. */
export interface ConfirmReasonInput {
  label: string;
  placeholder?: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  minLength: number;
  maxLength: number;
}

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'destructive' | 'default';
  onConfirm: () => void;
  icon?: ReactNode;
  loading?: boolean;
  /** When set, confirming needs at least `minLength` characters in it. */
  reason?: ConfirmReasonInput;
}

const ConfirmDialog: FC<ConfirmDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'destructive',
  onConfirm,
  icon,
  loading = false,
  reason,
}) => {
  const reasonLength = reason?.value.trim().length ?? 0;
  const reasonMissing = !!reason && reasonLength < reason.minLength;
  return (
  <Dialog open={open} onOpenChange={(v) => !loading && onOpenChange(v)}>
    <DialogContent className={reason ? 'sm:max-w-md' : 'sm:max-w-sm'}>
      <DialogHeader>
        <DialogTitle className='flex items-center gap-2'>
          {icon || <AlertTriangle className='h-5 w-5 text-amber-500' />}
          {title}
        </DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {reason && (
        <div className='space-y-1.5'>
          <Label htmlFor='confirm-reason'>{reason.label}</Label>
          <Textarea
            id='confirm-reason'
            value={reason.value}
            onChange={(e) => reason.onChange(e.target.value)}
            placeholder={reason.placeholder}
            maxLength={reason.maxLength}
            rows={4}
            disabled={loading}
            aria-required
          />
          <div className='flex justify-between gap-2 text-xs text-muted-foreground'>
            <span>{reason.hint}</span>
            <span>
              {reasonLength}/{reason.maxLength}
            </span>
          </div>
        </div>
      )}
      <DialogFooter className='gap-2'>
        <Button variant='outline' onClick={() => onOpenChange(false)} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant={variant}
          onClick={onConfirm}
          disabled={loading || reasonMissing}
          className='gap-1.5'
        >
          {loading && <ModernSpinner size='sm' color={variant === 'destructive' ? 'primary-foreground' : 'primary'} />}
          {confirmLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  );
};

export default ConfirmDialog;
