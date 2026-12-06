import { forwardRef, memo, useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { normalizeCodeInput, RECOVERY_INPUT_MAX, TOTP_LENGTH, type CodeMode } from '@/lib/two-factor';

interface TwoFactorCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  mode: CodeMode;
  /** When provided, shows the "Use a recovery code" / "Use authenticator app" toggle. */
  onModeChange?: (mode: CodeMode) => void;
  label?: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  size?: 'default' | 'lg';
}

const TwoFactorCodeInput = forwardRef<HTMLInputElement, TwoFactorCodeInputProps>(
  ({ value, onChange, mode, onModeChange, label, error, disabled, autoFocus, size = 'default' }, ref) => {
    const id = useId();
    const errorId = `${id}-error`;
    const isTotp = mode === 'totp';

    return (
      <div className='space-y-2'>
        <div className='flex items-center justify-between gap-2'>
          <Label htmlFor={id}>{label ?? (isTotp ? 'Authentication code' : 'Recovery code')}</Label>
          {onModeChange && (
            <button
              type='button'
              disabled={disabled}
              onClick={() => onModeChange(isTotp ? 'recovery' : 'totp')}
              className='text-xs text-primary hover:underline disabled:pointer-events-none disabled:opacity-50'
            >
              {isTotp ? 'Use a recovery code' : 'Use authenticator app'}
            </button>
          )}
        </div>
        <Input
          ref={ref}
          id={id}
          type='text'
          inputMode={isTotp ? 'numeric' : 'text'}
          autoComplete={isTotp ? 'one-time-code' : 'off'}
          autoCapitalize={isTotp ? undefined : 'characters'}
          spellCheck={false}
          maxLength={isTotp ? TOTP_LENGTH : RECOVERY_INPUT_MAX}
          placeholder={isTotp ? '000000' : 'ABCDE-FGHJK'}
          value={value}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChange(normalizeCodeInput(e.target.value, mode))}
          className={cn(
            'text-center font-mono',
            size === 'lg' ? 'text-2xl' : 'text-lg',
            isTotp ? 'tracking-[0.5em]' : 'tracking-[0.2em]',
            error && 'border-destructive',
          )}
        />
        {error && (
          <p id={errorId} role='alert' className='text-xs text-destructive'>
            {error}
          </p>
        )}
      </div>
    );
  },
);
TwoFactorCodeInput.displayName = 'TwoFactorCodeInput';

export default memo(TwoFactorCodeInput);
