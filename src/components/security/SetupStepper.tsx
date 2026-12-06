import { memo, type FC } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export const SETUP_STEPS = ['Get ready', 'Verify it’s you', 'Scan', 'Confirm', 'Save codes'] as const;

interface SetupStepperProps {
  /** Zero-based index into SETUP_STEPS. */
  current: number;
}

const SetupStepper: FC<SetupStepperProps> = ({ current }) => (
  <nav aria-label='Setup progress'>
    <ol className='flex items-center'>
      {SETUP_STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className={cn('flex items-center', i < SETUP_STEPS.length - 1 && 'flex-1')}>
            <div className='flex flex-col items-center gap-1'>
              <span
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold transition-colors',
                  done && 'border-primary bg-primary text-primary-foreground',
                  active && 'border-primary bg-primary/10 text-primary ring-4 ring-primary/10',
                  !done && !active && 'border-border text-muted-foreground',
                )}
              >
                {done ? <Check className='h-3.5 w-3.5' strokeWidth={3} /> : i + 1}
              </span>
              <span
                className={cn(
                  'whitespace-nowrap text-[10px] font-medium',
                  active ? 'text-foreground' : 'text-muted-foreground',
                  // Keep it compact on narrow screens: only the current label is shown.
                  !active && 'hidden sm:block',
                )}
              >
                {label}
              </span>
            </div>
            {i < SETUP_STEPS.length - 1 && (
              <div className={cn('mx-1 mb-5 h-0.5 flex-1 rounded-full transition-colors', done ? 'bg-primary' : 'bg-border')} />
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);

export default memo(SetupStepper);
