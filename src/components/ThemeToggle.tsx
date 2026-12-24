import { useSyncExternalStore, type FC } from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type ThemeMode = 'light' | 'dark' | 'system';

const MODES: { value: ThemeMode; icon: LucideIcon; label: string }[] = [
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'dark', icon: Moon, label: 'Dark' },
  { value: 'system', icon: Monitor, label: 'System' },
];

const noopSubscribe = () => () => {};

interface ThemeToggleProps {
  /** `floating` pins an icon-only switch to the top corner (auth screens); `inline` fills its container with labels (sidebar). */
  variant?: 'floating' | 'inline';
  className?: string;
}

const ThemeToggle: FC<ThemeToggleProps> = ({
  variant = 'floating',
  className,
}) => {
  const { theme, setTheme } = useTheme();
  // next-themes reads the stored choice after mount; hold off on highlighting until then.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const active = mounted ? (theme ?? 'system') : null;
  const isInline = variant === 'inline';

  return (
    <div
      role='radiogroup'
      aria-label='Theme'
      className={cn(
        'flex items-center gap-0.5 rounded-full border border-border p-0.5',
        isInline
          ? 'w-full rounded-lg bg-muted/50'
          : 'absolute right-4 top-4 z-20 bg-card/80 shadow-md backdrop-blur-sm',
        className,
      )}
    >
      {MODES.map(({ value, icon: Icon, label }) => {
        const selected = active === value;
        return (
          <button
            key={value}
            type='button'
            role='radio'
            aria-checked={selected}
            aria-label={label}
            title={label}
            onClick={() => setTheme(value)}
            className={cn(
              'flex items-center justify-center gap-1.5 text-xs font-medium transition-colors',
              isInline ? 'flex-1 rounded-md px-2 py-1.5' : 'rounded-full p-2',
              selected
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon size={isInline ? 14 : 16} />
            {isInline && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
};

export default ThemeToggle;
