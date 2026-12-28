export type MetricsRange = '24h' | '7d' | '30d';

export type HealthComponentKey = 'api' | 'database' | 'cache' | 'ai' | 'hosting';

export type HealthStatus = 'operational' | 'degraded' | 'down' | 'unknown';

export interface PlatformSummary {
  websites: { published: number; total: number };
  aiQueries: {
    last24h: number;
    previous24h: number;
    failed24h: number;
    bySource: { source: string; calls: number }[];
  };
  responseTime: {
    avgMs: number | null;
    p95Ms: number | null;
    requests24h: number;
    errorRate: number;
  };
  uptime: { percent: number | null; since: string | null };
}

export interface HealthComponent {
  key: HealthComponentKey;
  name: string;
  status: HealthStatus;
  latencyMs: number | null;
  uptime30d: number | null;
  error?: string;
  /** What to check first, while the component is not operational. */
  hint?: string;
  daily: { date: string; uptime: number | null }[];
}

export interface HealthIncident {
  component: HealthComponentKey;
  status: 'degraded' | 'down';
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number;
  error?: string;
  hint?: string;
  /** API outages: restart (clean shutdown) or crash. */
  cause?: 'restart' | 'crash';
}

export type HealthAlertKind =
  | 'down'
  | 'degraded'
  | 'escalated'
  | 'reminder'
  | 'recovered'
  | 'api_restarted';

/** Pushed live on the admin socket. */
export interface HealthAlert {
  kind: HealthAlertKind;
  component: HealthComponentKey;
  componentName: string;
  status: HealthStatus;
  title: string;
  summary: string;
  error?: string;
  hint: string;
  startedAt: string;
  durationMinutes: number;
  at: string;
}

/** One entry of the health log. */
export interface HealthEvent {
  kind: 'api_started' | 'api_stopping' | 'alert';
  at: string;
  component?: HealthComponentKey;
  alert?: HealthAlertKind;
  status?: HealthStatus;
  startedAt?: string;
  durationMinutes?: number;
  error?: string;
  hint?: string;
  cause?: 'restart' | 'crash';
  signal?: string;
  uptimeSeconds?: number;
  memoryMb?: number;
  instance?: { id?: string; commit?: string };
}

export interface PlatformHealth {
  overall: HealthStatus;
  checkedAt: string | null;
  components: HealthComponent[];
  incidents: HealthIncident[];
}

export interface TrafficPoint {
  start: string;
  requests: number;
  errors: number;
  avgMs: number | null;
}

export interface PlatformTraffic {
  range: MetricsRange;
  granularity: 'hour' | 'day';
  points: TrafficPoint[];
  totals: { requests: number; errors: number; peak: TrafficPoint | null };
}

export interface FeatureAdoption {
  key: string;
  name: string;
  uses: number;
  businesses: number;
  adoptionRate: number;
}

export interface PlatformFeatures {
  range: MetricsRange;
  activeBusinesses: number;
  features: FeatureAdoption[];
}
