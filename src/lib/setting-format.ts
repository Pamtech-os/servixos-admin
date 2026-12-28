import type {
  CreditPack,
  ModelPrice,
  PlatformSetting,
  RateLimitValue,
  SettingCategory,
  SettingUnit,
} from '@/types/platform-settings';

export const CATEGORY_LABELS: Record<SettingCategory, string> = {
  plans: 'Plans',
  ai_credits: 'AI credits',
  bookings: 'Bookings and deposits',
  ai_suggestions: 'AI suggestions',
  ai_features: 'Other AI features',
  onboarding: 'Onboarding',
  website: 'Website',
  security: 'Security',
  rate_limits: 'Rate limits',
  uploads: 'Uploads',
  team: 'Team and calls',
  cache: 'Cache lifetimes',
  monitoring: 'Health alerts',
};

export const UNLIMITED = -1;
export const MB = 1024 * 1024;

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const usdFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const formatNumber = (n: number) => numberFormat.format(n);
export const formatUsd = (dollars: number) => usdFormat.format(dollars);

/**
 * Stored value ÷ scale = the number an admin types. Bytes are edited as MB and cents as dollars;
 * everything else is edited as stored.
 */
export const unitScale = (unit: SettingUnit | null): number =>
  unit === 'bytes' ? MB : unit === 'usd_cents' ? 100 : 1;

/** The word shown after a number field. */
export const unitSuffix = (unit: SettingUnit | null): string => {
  switch (unit) {
    case null:
      return '';
    case 'bytes':
      return 'MB';
    case 'usd':
    case 'usd_cents':
      return 'USD';
    case 'percent':
      return '%';
    default:
      return unit;
  }
};

const oneDecimal = (n: number) => formatNumber(Math.round(n * 10) / 10);

const humanDuration = (seconds: number): string => {
  if (seconds < 60) return `${oneDecimal(seconds)} s`;
  if (seconds < 3600) return `${oneDecimal(seconds / 60)} min`;
  const [n, unit] = seconds < 86_400 ? [seconds / 3600, 'hour'] : [seconds / 86_400, 'day'];
  const shown = oneDecimal(n);
  return `${shown} ${unit}${shown === '1' ? '' : 's'}`;
};

/** Seconds over an hour, and milliseconds over a second, also shown in a larger unit. */
export const durationHint = (unit: SettingUnit | null, n: number): string | null => {
  if (!Number.isFinite(n) || n < 0) return null;
  if (unit === 'seconds' && n > 3600) return humanDuration(n);
  if (unit === 'milliseconds' && n >= 1000) return humanDuration(n / 1000);
  return null;
};

/** A single number in its unit: "10 MB", "$0.01", "7 days", "50%". */
export const formatScalar = (n: number, unit: SettingUnit | null): string => {
  switch (unit) {
    case 'bytes':
      return `${formatNumber(n / MB)} MB`;
    case 'usd':
      return formatUsd(n);
    case 'usd_cents':
      return formatUsd(n / 100);
    case 'percent':
      return `${formatNumber(n)}%`;
    case null:
    case 'count':
      return formatNumber(n);
    default:
      return `${formatNumber(n)} ${unit}`;
  }
};

/** "0 to 1,000,000", in the units the admin types. */
export const formatRange = (s: Pick<PlatformSetting, 'min' | 'max' | 'unit'>): string | null => {
  if (s.min === null || s.max === null) return null;
  const scale = unitScale(s.unit);
  return `${formatNumber(s.min / scale)} to ${formatNumber(s.max / scale)}`;
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isRateLimit = (v: unknown): v is RateLimitValue =>
  isRecord(v) && typeof v.limit === 'number' && typeof v.windowSeconds === 'number';

const isModelPrice = (v: unknown): v is ModelPrice =>
  isRecord(v) && ['input', 'output', 'cacheWrite', 'cacheRead'].every((f) => typeof v[f] === 'number');

const isPackList = (v: unknown): v is CreditPack[] =>
  Array.isArray(v) && v.every((p) => isRecord(p) && typeof p.credits === 'number' && typeof p.priceUsd === 'number');

const formatWindow = (seconds: number) =>
  seconds === 60 ? 'minute' : seconds === 3600 ? 'hour' : seconds === 86_400 ? 'day' : `${formatNumber(seconds)} s`;

const formatModelPrice = (p: ModelPrice) =>
  `in $${formatNumber(p.input)} · out $${formatNumber(p.output)} · cache write $${formatNumber(p.cacheWrite)} · cache read $${formatNumber(p.cacheRead)}`;

type ValueMeta = Pick<PlatformSetting, 'type' | 'unit' | 'allowUnlimited'>;

/**
 * A short, readable form of any setting value, for history rows and the confirmation dialog.
 * Without `meta` (a setting removed in a later release) the value is shown as JSON.
 */
export const formatSettingValue = (value: unknown, meta?: ValueMeta): string => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'number') {
    if (meta?.allowUnlimited && value === UNLIMITED) return 'Unlimited';
    return formatScalar(value, meta?.unit ?? null);
  }
  if (isRateLimit(value)) return `${formatNumber(value.limit)} per ${formatWindow(value.windowSeconds)}`;
  if (isModelPrice(value)) return formatModelPrice(value);
  if (isPackList(value)) {
    return value
      .map((p) => `${p.id}: ${formatNumber(p.credits)} for ${formatUsd(p.priceUsd / 100)}`)
      .join(' · ');
  }
  if (Array.isArray(value) && value.every((v) => typeof v === 'number')) {
    return value.map((v) => `${formatNumber(v)}%`).join(', ');
  }
  if (Array.isArray(value) && value.every((e) => Array.isArray(e) && e.length === 2)) {
    return `${value.length} model price${value.length === 1 ? '' : 's'}`;
  }
  if (isRecord(value) && Object.values(value).every((v) => typeof v === 'number')) {
    return Object.entries(value)
      .map(([k, v]) => `${k} ${formatNumber(v as number)}`)
      .join(' · ');
  }
  return JSON.stringify(value);
};

/** Structural equality for JSON values (no Dates, functions or cycles). */
export const jsonEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((v, i) => jsonEqual(v, bb[i]));
  }
  const ak = Object.keys(a);
  const bo = b as Record<string, unknown>;
  return (
    ak.length === Object.keys(bo).length &&
    ak.every((k) => Object.prototype.hasOwnProperty.call(bo, k) && jsonEqual((a as Record<string, unknown>)[k], bo[k]))
  );
};

const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** "22 Dec 2026, 09:14" */
/** 12-hour time with AM/PM, e.g. "28 Dec 2026, 11:27 PM" (en-GB writes "pm", so it is upper-cased). */
export const formatChangeTime = (iso: string) =>
  dateTimeFormat
    .formatToParts(new Date(iso))
    .map((part) => (part.type === 'dayPeriod' ? part.value.toUpperCase() : part.value))
    .join('');
