import { useState, type FC, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import ModernSpinner from '@/components/ModernSpinner';
import PasswordInput from '@/components/password/PasswordInput';
import PasswordRules from '@/components/password/PasswordRules';
import SuggestPasswordButton from '@/components/password/SuggestPasswordButton';
import { useAuth } from '@/contexts/AuthContext';
import { ApiError } from '@/lib/api-client';
import { firstBrokenRule } from '@/lib/password-policy';

type Field = 'current' | 'next' | 'confirm' | 'form';

interface ChangePasswordFormProps {
  onChanged?: () => void;
  submitLabel?: string;
}

/**
 * Current / new / confirm password, with a strong-password suggestion and a live rules list.
 * The API signs every other browser out and keeps this one signed in.
 */
const ChangePasswordForm: FC<ChangePasswordFormProps> = ({ onChanged, submitLabel = 'Change password' }) => {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [saving, setSaving] = useState(false);

  const validate = () => {
    const errs: Partial<Record<Field, string>> = {};
    if (!current) errs.current = 'Current password is required';
    const broken = firstBrokenRule(next);
    if (!next) errs.next = 'New password is required';
    else if (broken) errs.next = `Needs ${broken.label.toLowerCase()}`;
    else if (next === current) errs.next = 'Choose a password different from your current one';
    if (next !== confirm) errs.confirm = 'Passwords do not match';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setErrors({});
      onChanged?.();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not change the password. Please try again.';
      // A wrong current password is a 400 naming it; anything else about the new one goes under it.
      if (err instanceof ApiError && /current password/i.test(message)) setErrors({ current: message });
      else if (err instanceof ApiError && err.statusCode === 400) setErrors({ next: message });
      else setErrors({ form: message });
    } finally {
      setSaving(false);
    }
  };

  const applySuggestion = (password: string) => {
    setNext(password);
    setConfirm(password);
    setErrors((errs) => ({ ...errs, next: undefined, confirm: undefined }));
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className='space-y-5' noValidate>
      {errors.form && (
        <p role='alert' className='rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive'>
          {errors.form}
        </p>
      )}

      <div className='space-y-2'>
        <Label htmlFor='current-password'>Current password</Label>
        <PasswordInput
          id='current-password'
          autoComplete='current-password'
          value={current}
          invalid={!!errors.current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        {errors.current && <p className='text-xs text-destructive'>{errors.current}</p>}
      </div>

      <div className='grid gap-4 sm:grid-cols-2'>
        <div className='space-y-2'>
          <div className='flex min-h-5 items-center justify-between gap-2'>
            <Label htmlFor='new-password'>New password</Label>
            <SuggestPasswordButton onSuggest={applySuggestion} disabled={saving} />
          </div>
          <PasswordInput
            id='new-password'
            autoComplete='new-password'
            value={next}
            invalid={!!errors.next}
            onChange={(e) => setNext(e.target.value)}
          />
          {errors.next && <p className='text-xs text-destructive'>{errors.next}</p>}
          <PasswordRules password={next} />
        </div>
        <div className='space-y-2'>
          <div className='flex min-h-5 items-center'>
            <Label htmlFor='confirm-password'>Confirm new password</Label>
          </div>
          <PasswordInput
            id='confirm-password'
            autoComplete='new-password'
            value={confirm}
            invalid={!!errors.confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {errors.confirm && <p className='text-xs text-destructive'>{errors.confirm}</p>}
        </div>
      </div>

      <div className='flex justify-end'>
        <Button type='submit' disabled={saving} className='gap-1.5'>
          {saving && <ModernSpinner size='sm' color='primary-foreground' />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
};

export default ChangePasswordForm;
