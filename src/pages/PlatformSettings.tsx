import { useCallback, useDeferredValue, useMemo, useState, type FC } from 'react';
import { motion } from 'framer-motion';
import { History, Lock, Search, SlidersHorizontal, Zap } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import ModernSpinner from '@/components/ModernSpinner';
import { PageHeader } from '@/components/shared';
import SettingCard, { type PeerConstraint } from '@/components/settings/SettingCard';
import SettingsHistory from '@/components/settings/SettingsHistory';
import { ApiError } from '@/lib/api-client';
import { CATEGORY_LABELS } from '@/lib/setting-format';
import { cn } from '@/lib/utils';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { usePlatformSettings } from '@/hooks/usePlatformSettings';
import { ADMIN_PERMISSIONS } from '@/types/roles';
import type { PlatformSetting, SettingCategory } from '@/types/platform-settings';

type View = 'settings' | 'history';
type CategoryFilter = SettingCategory | 'all';

const MEDIUM_SCORE = 'suggestions.mediumPriorityScore';
const HIGH_SCORE = 'suggestions.highPriorityScore';
/** Table editors need the full width. */
const WIDE_SETTINGS: ReadonlySet<string> = new Set(['aiCredits.modelPrices']);

interface IndexedSetting {
  setting: PlatformSetting;
  /** Lower-cased key, label, description and both help texts. */
  haystack: string;
}

const buildIndex = (settings: PlatformSetting[]): IndexedSetting[] =>
  settings.map((setting) => ({
    setting,
    haystack: [setting.key, setting.label, setting.description, setting.help.why, setting.help.effect]
      .join('\n')
      .toLowerCase(),
  }));

/** Every word must appear somewhere, so "lockout window" finds the setting whatever the word order. */
const matches = (haystack: string, terms: readonly string[]) => terms.every((t) => haystack.includes(t));

/** medium < high is checked by the API; mirroring it lets the card say so before saving. */
const buildPeers = (byKey: ReadonlyMap<string, PlatformSetting>): Record<string, PeerConstraint> => {
  const medium = byKey.get(MEDIUM_SCORE);
  const high = byKey.get(HIGH_SCORE);
  if (!medium || !high || typeof medium.value !== 'number' || typeof high.value !== 'number') return {};
  return {
    [MEDIUM_SCORE]: { label: high.label, value: high.value, mustBe: 'below' },
    [HIGH_SCORE]: { label: medium.label, value: medium.value, mustBe: 'above' },
  };
};

const NoAccess: FC = () => (
  <Card>
    <CardContent className='flex flex-col items-center gap-2 py-16 text-center'>
      <Lock className='h-8 w-8 text-muted-foreground' />
      <p className='font-medium'>Your admin role does not include platform settings</p>
      <p className='max-w-md text-sm text-muted-foreground'>
        Viewing needs the “View Platform Settings” permission. Ask an admin to add it to your role.
      </p>
    </CardContent>
  </Card>
);

const Centered: FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className='flex h-64 items-center justify-center'>{children}</div>
);

const ViewTab: FC<{ active: boolean; onClick: () => void; icon: typeof History; label: string }> = ({
  active, onClick, icon: Icon, label,
}) => (
  <button
    type='button'
    role='tab'
    aria-selected={active}
    onClick={onClick}
    className={cn(
      'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
      active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
    )}
  >
    <Icon className='h-4 w-4' /> {label}
  </button>
);

const PlatformSettings: FC = () => {
  const permissions = useAdminPermissions();
  const canView = permissions.has(ADMIN_PERMISSIONS.SETTINGS_VIEW);
  const canManage = permissions.has(ADMIN_PERMISSIONS.SETTINGS_MANAGE);
  const { data: settings, isLoading, isError, error } = usePlatformSettings(canView);

  const [view, setView] = useState<View>('settings');
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [search, setSearch] = useState('');
  // Typing stays responsive while up to 206 cards re-filter in the background.
  const deferredSearch = useDeferredValue(search);

  const index = useMemo(() => buildIndex(settings ?? []), [settings]);
  const byKey = useMemo(() => new Map((settings ?? []).map((s) => [s.key, s])), [settings]);
  const peers = useMemo(() => buildPeers(byKey), [byKey]);

  const { searched, groups, counts } = useMemo(() => {
    const terms = deferredSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = terms.length ? index.filter((e) => matches(e.haystack, terms)) : index;
    // One pass: per-category counts for the chips and groups in registry order.
    const countMap = new Map<SettingCategory, number>();
    const groupMap = new Map<SettingCategory, PlatformSetting[]>();
    for (const { setting } of hits) {
      countMap.set(setting.category, (countMap.get(setting.category) ?? 0) + 1);
      if (category !== 'all' && setting.category !== category) continue;
      const list = groupMap.get(setting.category);
      if (list) list.push(setting);
      else groupMap.set(setting.category, [setting]);
    }
    return { searched: hits.length, groups: [...groupMap], counts: countMap };
  }, [index, deferredSearch, category]);

  const categories = useMemo(() => [...new Set(index.map((e) => e.setting.category))], [index]);
  const shown = groups.reduce((n, [, list]) => n + list.length, 0);

  const showHistory = useCallback((key: string | null) => {
    setHistoryKey(key);
    setView('history');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const header = (
    <PageHeader
      title='Platform Settings'
      subtitle='Plan limits, AI credits, security, rate limits and more, changed without a deploy'
      action={
        canView && (
          <div role='tablist' aria-label='Settings view' className='flex gap-1 rounded-lg bg-muted p-1'>
            <ViewTab active={view === 'settings'} onClick={() => setView('settings')} icon={SlidersHorizontal} label='Settings' />
            <ViewTab active={view === 'history'} onClick={() => showHistory(null)} icon={History} label='Change history' />
          </div>
        )
      }
    />
  );

  if (permissions.isLoading) return <div className='space-y-6'>{header}<Centered><ModernSpinner size='md' color='primary' /></Centered></div>;
  const forbidden = !canView || (error instanceof ApiError && error.statusCode === 403);
  if (forbidden) return <div className='space-y-6'>{header}<NoAccess /></div>;

  return (
    <div className='space-y-6'>
      {header}

      {isLoading ? (
        <Centered><ModernSpinner size='md' color='primary' /></Centered>
      ) : isError || !settings ? (
        <Card><CardContent className='py-12 text-center text-sm text-muted-foreground'>Could not load the platform settings.</CardContent></Card>
      ) : view === 'history' ? (
        <SettingsHistory key={historyKey ?? '*'} settingKey={historyKey} onClearKey={() => setHistoryKey(null)} byKey={byKey} />
      ) : (
        <>
          <div className='flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm'>
            <Zap className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
            <p>
              Every change is checked against the setting’s type and range, goes live on every API server within
              15 seconds and is kept in the history. Nothing restarts.
              {!canManage && ' Your role can view these settings but not change them.'}
            </p>
          </div>

          <div className='space-y-3'>
            <div className='relative'>
              <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                type='search'
                aria-label='Search settings'
                placeholder='Search key, name or explanation (for example “lockout” or “pricing page”)'
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className='pl-9'
              />
            </div>
            <div className='flex flex-wrap gap-2' role='group' aria-label='Category'>
              {(['all', ...categories] as CategoryFilter[]).map((c) => {
                const count = c === 'all' ? searched : (counts.get(c) ?? 0);
                return (
                  <button
                    key={c}
                    type='button'
                    aria-pressed={category === c}
                    onClick={() => setCategory(c)}
                    disabled={c !== 'all' && count === 0}
                    className={cn(
                      'rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-40',
                      category === c
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    {c === 'all' ? 'All categories' : CATEGORY_LABELS[c]} <span className='tabular-nums opacity-70'>{count}</span>
                  </button>
                );
              })}
            </div>
            <p className='text-sm text-muted-foreground' aria-live='polite'>
              {shown} of {settings.length} settings
            </p>
          </div>

          {groups.length === 0 ? (
            <Card><CardContent className='py-12 text-center text-sm text-muted-foreground'>No setting matches “{deferredSearch}”.</CardContent></Card>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className='space-y-8'>
              {groups.map(([cat, list]) => (
                <section key={cat} aria-labelledby={`settings-${cat}`} className='space-y-3'>
                  <h2 id={`settings-${cat}`} className='flex items-baseline gap-2 text-lg font-semibold'>
                    {CATEGORY_LABELS[cat] ?? cat}
                    <span className='text-sm font-normal text-muted-foreground'>{list.length}</span>
                  </h2>
                  <div className='grid gap-4 xl:grid-cols-2'>
                    {list.map((s) => (
                      // Off-screen cards skip layout and paint until scrolled near.
                      <div
                        key={s.key}
                        className={cn(
                          '[contain-intrinsic-size:auto_280px] [content-visibility:auto]',
                          WIDE_SETTINGS.has(s.key) && 'xl:col-span-2',
                        )}
                      >
                        <SettingCard setting={s} canManage={canManage} peer={peers[s.key]} onShowAllHistory={showHistory} />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </motion.div>
          )}
        </>
      )}
    </div>
  );
};

export default PlatformSettings;
