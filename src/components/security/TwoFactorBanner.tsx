import { memo, useState, type FC } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ShieldAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useTwoFactorStatus } from '@/hooks/useTwoFactor';
import type { SecurityLocationState } from './TwoFactorCard';

const SECURITY_PATH = '/security';
const dismissKey = (adminId: string) => `srv_2fa_banner_dismissed:${adminId}`;

// Session-scoped dismissal: "later" hides it for this browser session only, so the
// reminder comes back next time without nagging during the current one.
const readDismissed = (key: string) => {
  try { return sessionStorage.getItem(key) === '1'; } catch { return false; }
};

/**
 * Slim, non-blocking reminder shown until the admin turns on 2FA.
 * Reads the shared, cached status query, so it costs no extra request on the Security page,
 * and it disappears the moment enabling succeeds (the mutation updates that cache).
 */
const TwoFactorBanner: FC = () => {
  const { admin } = useAuth();
  const { data: status } = useTwoFactorStatus();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const key = dismissKey(admin?.id ?? 'self');
  const [dismissedKey, setDismissedKey] = useState<string | null>(() => (readDismissed(key) ? key : null));
  const dismissed = dismissedKey === key;

  const visible = status?.enabled === false && !dismissed && pathname !== SECURITY_PATH;

  const handleDismiss = () => {
    try { sessionStorage.setItem(key, '1'); } catch { /* storage unavailable: hide for this render tree only */ }
    setDismissedKey(key);
  };

  const handleSetup = () => {
    const state: SecurityLocationState = { openTwoFactorSetup: true };
    navigate(SECURITY_PATH, { state });
  };

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          key='2fa-banner'
          role='region'
          aria-label='Security recommendation'
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className='overflow-hidden'
        >
          <div className='container mx-auto px-4 pt-4 md:px-6 lg:px-8'>
            <div className='flex items-center gap-3 rounded-xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-3 py-2.5 sm:px-4'>
              <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary'>
                <ShieldAlert className='h-4 w-4' />
              </div>
              <p className='min-w-0 flex-1 text-sm'>
                <span className='font-medium'>Secure your admin account.</span>{' '}
                <span className='hidden text-muted-foreground sm:inline'>
                  Turn on two-factor authentication. It only takes 2 minutes.
                </span>
              </p>
              <Button size='sm' className='h-8 shrink-0 gap-1 px-3 text-xs' onClick={handleSetup}>
                Set up now <ArrowRight className='h-3.5 w-3.5' />
              </Button>
              <button
                type='button'
                onClick={handleDismiss}
                aria-label='Remind me later'
                title='Remind me later'
                className='shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
              >
                <X className='h-4 w-4' />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default memo(TwoFactorBanner);
