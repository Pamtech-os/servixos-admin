import type { FC } from 'react';
import { Check, Circle } from 'lucide-react';
import { PASSWORD_RULES } from '@/lib/password-policy';
import { cn } from '@/lib/utils';

/** Live checklist of the password rules under the new-password field. */
const PasswordRules: FC<{ password: string }> = ({ password }) => (
  <ul className='space-y-1 text-xs' aria-label='Password requirements'>
    {PASSWORD_RULES.map((rule) => {
      const met = rule.test(password);
      return (
        <li
          key={rule.label}
          className={cn('flex items-center gap-1.5', met ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')}
        >
          {met ? <Check size={12} aria-hidden /> : <Circle size={12} aria-hidden />}
          {rule.label}
          <span className='sr-only'>{met ? '(met)' : '(not met)'}</span>
        </li>
      );
    })}
  </ul>
);

export default PasswordRules;
