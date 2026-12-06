import { forwardRef, useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface PasswordFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ value, onChange, label = 'Current password', error, disabled, autoFocus }, ref) => {
    const id = useId();
    const [visible, setVisible] = useState(false);
    return (
      <div className='space-y-2'>
        <Label htmlFor={id}>{label}</Label>
        <div className='relative'>
          <Input
            ref={ref}
            id={id}
            type={visible ? 'text' : 'password'}
            autoComplete='current-password'
            placeholder='••••••••'
            value={value}
            disabled={disabled}
            autoFocus={autoFocus}
            aria-invalid={!!error}
            onChange={(e) => onChange(e.target.value)}
            className={cn('pr-10', error && 'border-destructive')}
          />
          <button
            type='button'
            tabIndex={-1}
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible((v) => !v)}
            className='absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground'
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {error && <p role='alert' className='text-xs text-destructive'>{error}</p>}
      </div>
    );
  },
);
PasswordField.displayName = 'PasswordField';

export default PasswordField;
