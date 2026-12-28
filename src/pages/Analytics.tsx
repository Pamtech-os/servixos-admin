import type { FC, ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  Clock,
  Cpu,
  Database,
  Globe,
  HelpCircle,
  Monitor,
  Server,
  Wifi,
  XCircle,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import ModernSpinner from '@/components/ModernSpinner';
import { formatRelativeTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  useHealthEvents,
  usePlatformFeatures,
  usePlatformHealth,
  usePlatformSummary,
  usePlatformTraffic,
} from '@/hooks/usePlatformAnalytics';
import type {
  HealthComponent,
  HealthComponentKey,
  HealthEvent,
  HealthIncident,
  HealthStatus,
  MetricsRange,
} from '@/types/platform-analytics';

const RANGE_OPTIONS: { value: MetricsRange; label: string }[] = [
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
];

const COMPONENT_ICONS: Record<HealthComponentKey, LucideIcon> = {
  api: Monitor,
  database: Database,
  cache: Server,
  ai: Cpu,
  hosting: Wifi,
};

const STATUS_STYLES: Record<HealthStatus, { icon: LucideIcon; text: string }> = {
  operational: { icon: CheckCircle, text: 'text-green-600 dark:text-green-400' },
  degraded: { icon: AlertTriangle, text: 'text-amber-600 dark:text-amber-400' },
  down: { icon: XCircle, text: 'text-red-600 dark:text-red-400' },
  unknown: { icon: HelpCircle, text: 'text-muted-foreground' },
};

const OVERALL_TEXT: Record<HealthStatus, string> = {
  operational: 'All systems operational',
  degraded: 'Some systems are degraded',
  down: 'Some systems are down',
  unknown: 'Status unknown',
};

const DASH = '—';

const formatNumber = (n: number) => n.toLocaleString('en-US');

const formatPercent = (value: number | null, digits = 2) =>
  value === null ? DASH : `${value.toFixed(digits)}%`;

const formatMs = (ms: number | null) => {
  if (ms === null) return DASH;
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
};

const formatDuration = (minutes: number) => {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
};

const formatShortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const formatBucket = (iso: string, granularity: 'hour' | 'day') =>
  granularity === 'hour'
    ? new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric' }).toLowerCase().replace(' ', '')
    : formatShortDate(iso);

const changeText = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 'New in the last 24h' : 'No AI calls yet';
  const change = ((current - previous) / previous) * 100;
  return `${change > 0 ? '+' : ''}${change.toFixed(0)}% vs previous 24h`;
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.4 } }),
};

const Loading: FC<{ className?: string }> = ({ className }) => (
  <div className={cn('flex items-center justify-center', className)}>
    <ModernSpinner size='sm' color='primary' />
  </div>
);

const LoadError: FC<{ className?: string }> = ({ className }) => (
  <div className={cn('flex items-center justify-center text-sm text-muted-foreground', className)}>
    Could not load this data. It will retry shortly.
  </div>
);

const RangeSelect: FC<{ value: MetricsRange; onChange: (r: MetricsRange) => void }> = ({
  value,
  onChange,
}) => (
  <Select value={value} onValueChange={(v) => onChange(v as MetricsRange)}>
    <SelectTrigger className='w-36 h-8 text-xs'>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {RANGE_OPTIONS.map((o) => (
        <SelectItem key={o.value} value={o.value}>
          {o.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

interface StatCardProps {
  index: number;
  label: string;
  icon: LucideIcon;
  value: ReactNode;
  hint: ReactNode;
  loading: boolean;
}

const StatCard: FC<StatCardProps> = ({ index, label, icon: Icon, value, hint, loading }) => (
  <motion.div custom={index} initial='hidden' animate='visible' variants={fadeUp}>
    <Card className='h-full'>
      <CardContent className='p-5'>
        <div className='flex items-center justify-between mb-3'>
          <span className='text-sm text-muted-foreground'>{label}</span>
          <Icon size={18} className='text-muted-foreground' />
        </div>
        {loading ? (
          <Loading className='h-14 justify-start' />
        ) : (
          <>
            <p className='text-3xl font-bold'>{value}</p>
            <p className='mt-1 text-xs text-muted-foreground'>{hint}</p>
          </>
        )}
      </CardContent>
    </Card>
  </motion.div>
);

const uptimeColor = (uptime: number | null) => {
  if (uptime === null) return 'bg-muted';
  if (uptime >= 99.9) return 'bg-green-500';
  return uptime >= 99 ? 'bg-amber-500' : 'bg-red-500';
};

/** One bar per day for the last 30 days; grey where nothing was measured. */
const UptimeStrip: FC<{ daily: HealthComponent['daily'] }> = ({ daily }) => (
  <div className='mt-3 flex h-5 gap-[2px]'>
    {daily.map((d) => (
      <div
        key={d.date}
        className={cn('flex-1 rounded-[1px]', uptimeColor(d.uptime))}
        title={`${formatShortDate(d.date)}: ${d.uptime === null ? 'no data' : `${d.uptime}% uptime`}`}
      />
    ))}
  </div>
);

const ComponentTile: FC<{ component: HealthComponent }> = ({ component }) => {
  const Icon = COMPONENT_ICONS[component.key];
  const style = STATUS_STYLES[component.status];
  const StatusIcon = style.icon;
  return (
    <div className='rounded-lg border border-border p-4'>
      <div className='flex items-center gap-3'>
        <Icon size={20} className='text-muted-foreground shrink-0' />
        <div className='min-w-0'>
          <p className='text-sm font-medium truncate'>{component.name}</p>
          <div className='flex items-center gap-2 mt-0.5 flex-wrap'>
            <span className={cn('inline-flex items-center gap-1 text-xs', style.text)}>
              <StatusIcon size={12} /> {component.status}
            </span>
            <span className='text-xs text-muted-foreground'>
              {formatPercent(component.uptime30d)}
            </span>
            {component.latencyMs !== null && (
              <span className='text-xs text-muted-foreground'>
                · {formatMs(component.latencyMs)}
              </span>
            )}
          </div>
        </div>
      </div>
      {component.status !== 'operational' && (component.error || component.hint) && (
        <div className='mt-3 space-y-1 text-xs'>
          {component.error && (
            <p className={cn('break-words', style.text)}>{component.error}</p>
          )}
          {component.hint && <p className='text-muted-foreground'>{component.hint}</p>}
        </div>
      )}
      <UptimeStrip daily={component.daily} />
    </div>
  );
};

const CAUSE_TEXT: Record<'restart' | 'crash', string> = {
  restart: 'clean shutdown',
  crash: 'crash or killed',
};

const IncidentRow: FC<{ incident: HealthIncident; name: string }> = ({ incident, name }) => {
  const [open, setOpen] = useState(false);
  const style = STATUS_STYLES[incident.status];
  const StatusIcon = style.icon;
  const hasDetails = Boolean(incident.error || incident.hint);
  return (
    <li className='py-2 text-sm'>
      <button
        type='button'
        className='flex w-full items-center justify-between gap-3 text-left disabled:cursor-default'
        onClick={() => setOpen((v) => !v)}
        disabled={!hasDetails}
        aria-expanded={hasDetails ? open : undefined}
      >
        <span className='flex items-center gap-2 min-w-0'>
          <StatusIcon size={14} className={cn('shrink-0', style.text)} />
          <span className='truncate'>
            {name} {incident.status}
            {incident.cause && (
              <span className='text-muted-foreground'> · {CAUSE_TEXT[incident.cause]}</span>
            )}
          </span>
        </span>
        <span className='flex shrink-0 items-center gap-1 text-xs text-muted-foreground'>
          {incident.endedAt === null && <span className={style.text}>Ongoing · </span>}
          {formatDuration(incident.durationMinutes)} ·{' '}
          {formatRelativeTime(new Date(incident.startedAt))}
          {hasDetails && (
            <ChevronDown size={14} className={cn('transition-transform', open && 'rotate-180')} />
          )}
        </span>
      </button>
      {open && hasDetails && (
        <div className='mt-2 ml-6 space-y-1 text-xs'>
          {incident.error && <p className='break-words'>{incident.error}</p>}
          {incident.hint && (
            <p className='text-muted-foreground'>
              <span className='font-medium text-foreground'>What to check: </span>
              {incident.hint}
            </p>
          )}
        </div>
      )}
    </li>
  );
};

const EVENT_TEXT: Record<string, string> = {
  down: 'down',
  degraded: 'degraded',
  escalated: 'got worse (now down)',
  reminder: 'still failing',
  recovered: 'recovered',
};

const eventLine = (event: HealthEvent, names: Map<string, string>): string => {
  const name = (event.component && names.get(event.component)) ?? event.component ?? 'Platform';
  if (event.kind === 'api_started') {
    return event.durationMinutes
      ? `API started after ${formatDuration(event.durationMinutes)} down (${CAUSE_TEXT[event.cause ?? 'crash']})`
      : 'API started';
  }
  if (event.kind === 'api_stopping') {
    return `API stopping (${event.signal ?? 'signal'}) after ${formatDuration(
      Math.round((event.uptimeSeconds ?? 0) / 60)
    )} up`;
  }
  return `${name} ${EVENT_TEXT[event.alert ?? ''] ?? event.alert ?? ''}${
    event.durationMinutes ? ` · ${formatDuration(event.durationMinutes)}` : ''
  }`;
};

const eventTone = (event: HealthEvent): string => {
  if (event.kind === 'api_stopping') return STATUS_STYLES.degraded.text;
  if (event.kind === 'api_started')
    return event.durationMinutes ? STATUS_STYLES.down.text : STATUS_STYLES.operational.text;
  if (event.alert === 'recovered') return STATUS_STYLES.operational.text;
  return event.status === 'down' ? STATUS_STYLES.down.text : STATUS_STYLES.degraded.text;
};

const HealthLog: FC<{ names: Map<string, string> }> = ({ names }) => {
  const { data, isLoading, isError } = useHealthEvents();
  if (isLoading) return <Loading className='h-16' />;
  if (isError || !data) return <LoadError className='h-16' />;
  if (data.length === 0) {
    return <p className='text-sm text-muted-foreground'>Nothing recorded yet.</p>;
  }
  return (
    <ul className='max-h-80 overflow-y-auto divide-y divide-border rounded-lg border border-border'>
      {data.map((event) => (
        <li key={`${event.kind}-${event.at}-${event.component ?? ''}`} className='px-3 py-2'>
          <div className='flex items-center justify-between gap-3 text-sm'>
            <span className={cn('min-w-0 truncate', eventTone(event))}>
              {eventLine(event, names)}
            </span>
            <span
              className='shrink-0 text-xs text-muted-foreground'
              title={new Date(event.at).toLocaleString()}
            >
              {formatRelativeTime(new Date(event.at))}
            </span>
          </div>
          {(event.error || event.hint) && (
            <div className='mt-1 space-y-0.5 text-xs text-muted-foreground'>
              {event.error && <p className='break-words'>{event.error}</p>}
              {event.hint && event.alert !== 'recovered' && <p>Check: {event.hint}</p>}
            </div>
          )}
          {(event.instance?.id || event.memoryMb) && (
            <p className='mt-0.5 text-[11px] text-muted-foreground'>
              {[
                event.instance?.id && `instance ${event.instance.id}`,
                event.instance?.commit && `commit ${event.instance.commit}`,
                event.memoryMb && `${event.memoryMb} MB`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
};

const SystemHealthCard: FC = () => {
  const { data, isLoading, isError } = usePlatformHealth();
  // Hash map from component key to its display name for the incident list and log.
  const names = useMemo(
    () => new Map<string, string>(data?.components.map((c) => [c.key, c.name]) ?? []),
    [data]
  );

  return (
    <Card>
      <CardHeader className='pb-4'>
        <div className='flex items-start justify-between gap-4'>
          <div>
            <CardTitle className='text-lg'>System Health</CardTitle>
            <CardDescription className={data ? STATUS_STYLES[data.overall].text : undefined}>
              {data ? OVERALL_TEXT[data.overall] : 'Checking…'}
            </CardDescription>
          </div>
          {data?.checkedAt && (
            <span className='text-xs text-muted-foreground'>
              Checked {formatRelativeTime(new Date(data.checkedAt))}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className='space-y-6'>
        {isLoading ? (
          <Loading className='h-24' />
        ) : isError || !data ? (
          <LoadError className='h-24' />
        ) : (
          <>
            <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4'>
              {data.components.map((c) => (
                <ComponentTile key={c.key} component={c} />
              ))}
            </div>
            <p className='text-xs text-muted-foreground'>
              Percentages are 30-day uptime; bars show each day&apos;s uptime.
            </p>
            <div>
              <h3 className='text-sm font-medium mb-1'>Recent incidents (7 days)</h3>
              {data.incidents.length === 0 ? (
                <p className='text-sm text-muted-foreground'>No incidents in the last 7 days.</p>
              ) : (
                <ul className='divide-y divide-border'>
                  {data.incidents.map((incident) => (
                    <IncidentRow
                      key={`${incident.component}-${incident.startedAt}`}
                      incident={incident}
                      name={names.get(incident.component) ?? incident.component}
                    />
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className='text-sm font-medium mb-1'>Live health log</h3>
              <p className='text-xs text-muted-foreground mb-2'>
                Starts, stops, alerts and recoveries, with the error and what to check. Admins with
                the Receive Health Alerts permission are also alerted here and by email.
              </p>
              <HealthLog names={names} />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

const TrafficCard: FC = () => {
  const [range, setRange] = useState<MetricsRange>('24h');
  const { data, isLoading, isError } = usePlatformTraffic(range);
  const chartData =
    data?.points.map((p) => ({ ...p, label: formatBucket(p.start, data.granularity) })) ?? [];

  return (
    <Card className='h-full'>
      <CardHeader className='pb-2'>
        <div className='flex items-start justify-between gap-4'>
          <div>
            <CardTitle className='text-lg'>API Traffic</CardTitle>
            <CardDescription>
              Requests per {data?.granularity === 'day' ? 'day' : 'hour'}
              {data &&
                ` · ${formatNumber(data.totals.requests)} total, ${formatNumber(data.totals.errors)} server errors`}
            </CardDescription>
          </div>
          <RangeSelect value={range} onChange={setRange} />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Loading className='h-72' />
        ) : isError || !data ? (
          <LoadError className='h-72' />
        ) : (
          <div className='h-72'>
            <ResponsiveContainer width='100%' height='100%'>
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id='trafficGrad' x1='0' y1='0' x2='0' y2='1'>
                    <stop offset='5%' stopColor='hsl(var(--primary))' stopOpacity={0.3} />
                    <stop offset='95%' stopColor='hsl(var(--primary))' stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray='3 3' className='stroke-border' />
                <XAxis
                  dataKey='label'
                  tick={{ fontSize: 12 }}
                  className='text-muted-foreground'
                  minTickGap={16}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  className='text-muted-foreground'
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: 8,
                    fontSize: 13,
                  }}
                  formatter={(value, name) => [
                    formatNumber(Number(value)),
                    name === 'errors' ? 'Server errors' : 'Requests',
                  ]}
                />
                <Area
                  type='monotone'
                  dataKey='requests'
                  stroke='hsl(var(--primary))'
                  fill='url(#trafficGrad)'
                  strokeWidth={2}
                />
                <Area
                  type='monotone'
                  dataKey='errors'
                  stroke='hsl(var(--destructive))'
                  fill='transparent'
                  strokeWidth={1.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const FeatureAdoptionCard: FC = () => {
  const [range, setRange] = useState<MetricsRange>('30d');
  const { data, isLoading, isError } = usePlatformFeatures(range);
  const maxUses = Math.max(1, ...(data?.features.map((f) => f.uses) ?? []));

  return (
    <Card className='h-full'>
      <CardHeader className='pb-2'>
        <div className='flex items-start justify-between gap-4'>
          <div>
            <CardTitle className='text-lg'>Feature Adoption</CardTitle>
            <CardDescription>
              Most used platform features
              {data && ` · ${formatNumber(data.activeBusinesses)} active businesses`}
            </CardDescription>
          </div>
          <RangeSelect value={range} onChange={setRange} />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Loading className='h-72' />
        ) : isError || !data ? (
          <LoadError className='h-72' />
        ) : (
          <div className='space-y-5 max-h-[22rem] overflow-y-auto pr-1'>
            {data.features.map((feature) => (
              <div key={feature.key} className='space-y-1.5'>
                <div className='flex items-center justify-between text-sm gap-3'>
                  <span className='font-medium truncate'>{feature.name}</span>
                  <span className='text-muted-foreground shrink-0'>
                    {formatNumber(feature.uses)} uses
                  </span>
                </div>
                <div className='h-2.5 w-full rounded-full bg-muted overflow-hidden'>
                  <motion.div
                    className='h-full rounded-full bg-primary'
                    initial={{ width: 0 }}
                    animate={{ width: `${(feature.uses / maxUses) * 100}%` }}
                    transition={{ duration: 0.8, delay: 0.2 }}
                  />
                </div>
                <p className='text-xs text-muted-foreground'>
                  {formatNumber(feature.businesses)}{' '}
                  {feature.businesses === 1 ? 'business' : 'businesses'} ·{' '}
                  {(feature.adoptionRate * 100).toFixed(0)}% adoption
                </p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const Analytics: FC = () => {
  const { data: summary, isLoading } = usePlatformSummary();

  const stats = [
    {
      label: 'Websites Published',
      icon: Globe,
      value: summary ? formatNumber(summary.websites.published) : DASH,
      hint: summary ? `${formatNumber(summary.websites.total)} websites created` : '',
    },
    {
      label: 'AI Queries (24h)',
      icon: Zap,
      value: summary ? formatNumber(summary.aiQueries.last24h) : DASH,
      hint: summary
        ? changeText(summary.aiQueries.last24h, summary.aiQueries.previous24h) +
          (summary.aiQueries.failed24h
            ? ` · ${formatNumber(summary.aiQueries.failed24h)} failed`
            : '')
        : '',
    },
    {
      label: 'Avg Response Time',
      icon: Clock,
      value: summary ? formatMs(summary.responseTime.avgMs) : DASH,
      hint: summary
        ? `p95 ${formatMs(summary.responseTime.p95Ms)} · ${(summary.responseTime.errorRate * 100).toFixed(2)}% errors (24h)`
        : '',
    },
    {
      label: 'Uptime (30d)',
      icon: CheckCircle,
      value: summary ? formatPercent(summary.uptime.percent) : DASH,
      hint: summary?.uptime.since
        ? `Measured since ${formatShortDate(summary.uptime.since)}`
        : 'Collecting data',
    },
  ];

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-2xl font-bold'>Platform Analytics</h1>
        <p className='text-sm text-muted-foreground'>System performance and feature usage</p>
      </div>

      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>
        {stats.map((stat, i) => (
          <StatCard key={stat.label} index={i} loading={isLoading} {...stat} />
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <SystemHealthCard />
      </motion.div>

      <div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <TrafficCard />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <FeatureAdoptionCard />
        </motion.div>
      </div>
    </div>
  );
};

export default Analytics;
