import { memo, useEffect, useRef, useState, type FC } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SetupCountdownProps {
  /** Epoch ms when the pending setup expires. */
  expiresAt: number;
  onExpire: () => void;
}

const WARN_BELOW_MS = 2 * 60_000;

const format = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** Isolated so the per-second tick re-renders only this element, not the whole dialog. */
const SetupCountdown: FC<SetupCountdownProps> = ({ expiresAt, onExpire }) => {
  const [remaining, setRemaining] = useState(() => expiresAt - Date.now());
  const onExpireRef = useRef(onExpire);
  useEffect(() => { onExpireRef.current = onExpire; }, [onExpire]);

  useEffect(() => {
    const tick = () => {
      const left = expiresAt - Date.now();
      setRemaining(left);
      if (left <= 0) {
        clearInterval(id);
        onExpireRef.current();
      }
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  return (
    <p
      className={cn(
        'flex items-center justify-center gap-1 text-xs',
        remaining < WARN_BELOW_MS ? 'text-amber-600' : 'text-muted-foreground',
      )}
    >
      <Clock className='h-3 w-3' /> This setup expires in {format(remaining)}
    </p>
  );
};

export default memo(SetupCountdown);
