import type { FC } from 'react';
import { Wand2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { generateStrongPassword } from '@/lib/password-generator';
import { cn } from '@/lib/utils';

interface SuggestPasswordButtonProps {
  onSuggest: (password: string) => void;
  disabled?: boolean;
  className?: string;
}

/** Fills in a random strong password and copies it, as the business portal does. */
const SuggestPasswordButton: FC<SuggestPasswordButtonProps> = ({ onSuggest, disabled, className }) => {
  const handleClick = async () => {
    const password = generateStrongPassword();
    onSuggest(password);
    try {
      await navigator.clipboard.writeText(password);
      toast.success('Strong password suggested and copied', {
        description: 'Save it in your password manager before you continue.',
      });
    } catch {
      toast.success('Strong password suggested', {
        description: 'Copy it and save it in your password manager before you continue.',
      });
    }
  };

  return (
    <button
      type='button'
      onClick={() => void handleClick()}
      disabled={disabled}
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
    >
      <Wand2 size={12} /> Suggest a strong password
    </button>
  );
};

export default SuggestPasswordButton;
