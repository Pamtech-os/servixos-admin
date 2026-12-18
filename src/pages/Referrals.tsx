import { useState, type FC, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Ban, Gift, Percent, RotateCcw, Trophy, Users, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import ModernSpinner from '@/components/ModernSpinner';
import {
  PageHeader, StatsGrid, SearchFilterBar, DataTablePagination, ConfirmDialog, EmptyState,
} from '@/components/shared';
import { ApiError } from '@/lib/api-client';
import { formatMinorUnits } from '@/lib/format';
import { useDebounce } from '@/hooks/useDebounce';
import {
  useReferralAction, useReferralSettings, useReferralStats, useReferrals, useUpdateReferralSettings,
} from '@/hooks/useReferrals';
import type {
  AdminReferral, ReferralMoneyTotal, ReferralSettings, ReferralStatus, ReferralStatusFilter,
  ReferralVoidReason,
} from '@/types/referrals';

const PAGE_LIMIT = 10;

const STATUS_CONFIG: Record<ReferralStatus, { label: string; className: string }> = {
  pending:   { label: 'Pending',   className: 'bg-muted text-muted-foreground border-border' },
  qualified: { label: 'Qualified', className: 'bg-primary/10 text-primary border-primary/20' },
  rewarded:  { label: 'Rewarded',  className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' },
  void:      { label: 'Void',      className: 'bg-destructive/10 text-destructive border-destructive/20' },
  expired:   { label: 'Expired',   className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
};

const STATUS_FILTERS: { value: ReferralStatusFilter; label: string }[] = [
  { value: 'all', label: 'All Status' },
  ...(Object.keys(STATUS_CONFIG) as ReferralStatus[]).map((value) => ({
    value,
    label: STATUS_CONFIG[value].label,
  })),
];

const VOID_REASONS: Record<ReferralVoidReason, string> = {
  self_referral: 'Shared card',
  payment_reversed: 'Refunded or disputed',
  admin: 'Voided by admin',
};

const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';

const formatTotals = (totals: ReferralMoneyTotal[] | undefined) =>
  totals?.length ? totals.map((t) => formatMinorUnits(t.amount, t.currency)).join(' + ') : '—';

const BusinessLink: FC<{ business: { id: string; name: string } }> = ({ business }) => (
  <Link to={`/businesses?view=${business.id}`} className='font-medium hover:text-primary hover:underline'>
    {business.name}
  </Link>
);

// ─── Settings ────────────────────────────────────────────────────────────────

type NumericSetting = Exclude<keyof ReferralSettings, 'enabled'>;

const NUMERIC_FIELDS: { key: NumericSetting; label: string; min: number; max: number; suffix: string }[] = [
  { key: 'refereeDiscountPercent', label: 'New business discount', min: 1, max: 90, suffix: '%' },
  { key: 'referrerRewardPercent',  label: 'Referrer reward',       min: 1, max: 90, suffix: '%' },
  { key: 'holdDays',               label: 'Hold period',           min: 0, max: 90, suffix: 'days' },
  { key: 'rewardExpiryDays',       label: 'Reward expiry',         min: 30, max: 1095, suffix: 'days' },
  { key: 'maxRewardsPerYear',      label: 'Max rewards a year',    min: 1, max: 120, suffix: 'rewards' },
];

const SettingsForm: FC<{ initial: ReferralSettings }> = ({ initial }) => {
  const [values, setValues] = useState(initial);
  const update = useUpdateReferralSettings();

  const changed = (Object.keys(values) as (keyof ReferralSettings)[]).filter(
    (key) => values[key] !== initial[key],
  );

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const patch = Object.fromEntries(changed.map((key) => [key, values[key]]));
    try {
      const saved = await update.mutateAsync(patch);
      setValues(saved);
      toast.success('Referral settings saved');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not save the settings');
    }
  };

  return (
    <form onSubmit={(e) => void onSubmit(e)} className='space-y-4'>
      <label className='flex items-center gap-2 text-sm font-medium'>
        <Checkbox
          checked={values.enabled}
          onCheckedChange={(checked) => setValues((v) => ({ ...v, enabled: checked === true }))}
        />
        Referral program enabled
      </label>
      <div className='grid gap-4 sm:grid-cols-2'>
        {NUMERIC_FIELDS.map(({ key, label, min, max, suffix }) => (
          <div key={key} className='space-y-1.5'>
            <Label htmlFor={`referral-${key}`}>{label}</Label>
            <div className='flex items-center gap-2'>
              <Input
                id={`referral-${key}`}
                type='number'
                inputMode='numeric'
                step={1}
                min={min}
                max={max}
                required
                value={Number.isNaN(values[key]) ? '' : values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.valueAsNumber }))}
              />
              <span className='w-16 shrink-0 text-xs text-muted-foreground'>{suffix}</span>
            </div>
            <p className='text-xs text-muted-foreground'>{min}–{max}</p>
          </div>
        ))}
      </div>
      <div className='space-y-1.5'>
        <Button
          type='submit'
          disabled={changed.length === 0 || update.isPending}
          className='gradient-bg gap-1.5 text-primary-foreground'
        >
          {update.isPending && <ModernSpinner size='sm' color='primary-foreground' />}
          Save
        </Button>
        <p className='text-xs text-muted-foreground'>
          Changes apply to new referrals only. Existing referrals keep the terms they were made with.
        </p>
      </div>
    </form>
  );
};

const SettingsCard: FC = () => {
  const { data, isLoading, isError } = useReferralSettings();
  return (
    <Card>
      <CardHeader>
        <CardTitle className='text-base'>Program settings</CardTitle>
        <CardDescription>Discounts, rewards and limits for new referrals</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className='flex h-24 items-center justify-center'><ModernSpinner size='sm' color='primary' /></div>
        ) : isError || !data ? (
          <p className='text-sm text-muted-foreground'>Could not load the settings.</p>
        ) : (
          // Keyed so a refetch with new values resets the form.
          <SettingsForm key={JSON.stringify(data)} initial={data} />
        )}
      </CardContent>
    </Card>
  );
};

// ─── Page ────────────────────────────────────────────────────────────────────

const Referrals: FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReferralStatusFilter>('all');
  const [pending, setPending] = useState<{ referral: AdminReferral; action: 'void' | 'reinstate' } | null>(null);
  const debouncedSearch = useDebounce(search, 350);

  const { data, isLoading, isFetching } = useReferrals({
    page, limit: PAGE_LIMIT, search: debouncedSearch, status: statusFilter,
  });
  const { data: stats } = useReferralStats();
  const action = useReferralAction();

  const referrals = data?.data ?? [];
  const meta = data?.meta;

  const statItems = [
    { label: 'Total referrals', value: stats ? stats.byStatus.total.toLocaleString() : '—', icon: Users },
    {
      label: 'Conversion rate',
      value: stats ? `${(stats.conversionRate * 100).toFixed(1)}%` : '—',
      icon: Percent,
      color: 'text-emerald-600',
    },
    { label: 'Referrer credit given', value: formatTotals(stats?.referrerRewards), icon: Wallet, color: 'text-secondary' },
    { label: 'New business discounts', value: formatTotals(stats?.refereeDiscounts), icon: Gift, color: 'text-accent' },
  ];

  const runAction = async () => {
    if (!pending) return;
    try {
      await action.mutateAsync({ id: pending.referral.id, action: pending.action });
      toast.success(
        pending.action === 'void' ? 'Referral voided. It will not pay out' : 'Referral reinstated',
      );
      setPending(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Action failed');
    }
  };

  return (
    <div className='space-y-6'>
      <PageHeader title='Referrals' subtitle='Track referrals, credit given and program settings' />

      <StatsGrid stats={statItems} />

      <div className='grid gap-6 lg:grid-cols-3'>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
          className='lg:col-span-1'
        >
          <Card className='h-full'>
            <CardHeader>
              <CardTitle className='flex items-center gap-2 text-base'>
                <Trophy className='h-4 w-4 text-amber-500' /> Top referrers
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!stats?.topReferrers.length ? (
                <p className='text-sm text-muted-foreground'>No referrers yet.</p>
              ) : (
                <ol className='space-y-3'>
                  {stats.topReferrers.map((r, i) => (
                    <li key={r.businessId} className='flex items-center gap-3'>
                      <span className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold'>
                        {i + 1}
                      </span>
                      <div className='min-w-0 flex-1 text-sm'>
                        <BusinessLink business={{ id: r.businessId, name: r.name }} />
                        <p className='text-xs text-muted-foreground'>
                          {r.total} referred · {r.paying} paying · {r.rewarded} rewarded
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className='lg:col-span-2'
        >
          <SettingsCard />
        </motion.div>
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder='Search by code or business name...'
        filters={
          <Select
            value={statusFilter}
            onValueChange={(v) => { setStatusFilter(v as ReferralStatusFilter); setPage(1); }}
          >
            <SelectTrigger className='w-40'><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map(({ value, label }) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <Card>
        <CardContent className='p-0'>
          <div className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Referrer</TableHead>
                  <TableHead>New business</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Discount / Reward</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className='text-right'>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  [...Array(PAGE_LIMIT)].map((_, i) => (
                    <TableRow key={i}>
                      {[...Array(7)].map((__, j) => (
                        <TableCell key={j}><div className='h-4 animate-pulse rounded bg-muted/60' /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : referrals.length === 0 ? (
                  <EmptyState icon={Gift} message='No referrals match your filters.' colSpan={7} />
                ) : (
                  referrals.map((r) => (
                    <TableRow key={r.id} className={isFetching ? 'opacity-60' : undefined}>
                      <TableCell className='font-mono text-sm'>{r.code}</TableCell>
                      <TableCell className='text-sm'><BusinessLink business={r.referrer} /></TableCell>
                      <TableCell className='text-sm'><BusinessLink business={r.referee} /></TableCell>
                      <TableCell>
                        <Badge variant='outline' className={STATUS_CONFIG[r.status].className}>
                          {STATUS_CONFIG[r.status].label}
                        </Badge>
                        {r.status === 'void' && r.voidReason && (
                          <p className='mt-1 text-xs text-muted-foreground'>{VOID_REASONS[r.voidReason]}</p>
                        )}
                      </TableCell>
                      <TableCell className='text-xs text-muted-foreground'>
                        <p>
                          {r.refereeDiscountPercent}% off
                          {r.refereeDiscount && ` · ${formatMinorUnits(r.refereeDiscount.amount, r.refereeDiscount.currency)}`}
                        </p>
                        <p>
                          {r.referrerRewardPercent}% reward
                          {r.referrerReward && ` · ${formatMinorUnits(r.referrerReward.amount, r.referrerReward.currency)}`}
                        </p>
                      </TableCell>
                      <TableCell className='text-sm text-muted-foreground'>{formatDate(r.createdAt)}</TableCell>
                      <TableCell className='text-right'>
                        {(r.status === 'pending' || r.status === 'qualified') && (
                          <Button
                            variant='ghost' size='sm' className='gap-1 text-destructive'
                            onClick={() => setPending({ referral: r, action: 'void' })}
                          >
                            <Ban className='h-3.5 w-3.5' /> Void
                          </Button>
                        )}
                        {r.status === 'void' && (
                          <Button
                            variant='ghost' size='sm' className='gap-1'
                            onClick={() => setPending({ referral: r, action: 'reinstate' })}
                          >
                            <RotateCcw className='h-3.5 w-3.5' /> Reinstate
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          {meta && (
            <DataTablePagination
              currentPage={meta.page}
              totalPages={meta.totalPages}
              startIndex={(meta.page - 1) * meta.limit + 1}
              endIndex={Math.min(meta.page * meta.limit, meta.total)}
              totalItems={meta.total}
              onPageChange={setPage}
            />
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.action === 'void' ? 'Void referral' : 'Reinstate referral'}
        description={
          pending?.action === 'void'
            ? `${pending.referral.referee.name}'s referral by ${pending.referral.referrer.name} will never pay out.`
            : `${pending?.referral.referee.name}'s referral will count again. If it had already qualified, the reward waits for the referrer's next invoice.`
        }
        confirmLabel={pending?.action === 'void' ? 'Void' : 'Reinstate'}
        variant={pending?.action === 'void' ? 'destructive' : 'default'}
        onConfirm={() => void runAction()}
        loading={action.isPending}
      />
    </div>
  );
};

export default Referrals;
