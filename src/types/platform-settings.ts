import type { PaginatedMeta } from './common';

export type SettingCategory =
  | 'plans'
  | 'ai_credits'
  | 'bookings'
  | 'ai_suggestions'
  | 'ai_features'
  | 'onboarding'
  | 'website'
  | 'security'
  | 'rate_limits'
  | 'uploads'
  | 'team'
  | 'cache'
  | 'monitoring';

export type SettingUnit =
  | 'count'
  | 'percent'
  | 'usd'
  | 'usd_cents'
  | 'credits'
  | 'tokens'
  | 'characters'
  | 'bytes'
  | 'milliseconds'
  | 'seconds'
  | 'minutes'
  | 'hours'
  | 'days'
  | 'months'
  | 'score'
  | 'ratio';

export type SettingType = 'integer' | 'number' | 'boolean' | 'json';

export interface SettingHelp {
  /** Why the setting exists: what it protects or pays for. */
  why: string;
  /** What raising, lowering or switching it does. */
  effect: string;
}

/** One runtime-editable platform value, as GET /admin/api/settings returns it. */
export interface PlatformSetting {
  key: string;
  category: SettingCategory;
  label: string;
  description: string;
  help: SettingHelp;
  type: SettingType;
  unit: SettingUnit | null;
  min: number | null;
  max: number | null;
  /** -1 is accepted and means unlimited. */
  allowUnlimited: boolean;
  /** For json settings: the expected shape, written for people. */
  shape: string | null;
  restartRequired: boolean;
  defaultValue: unknown;
  value: unknown;
  overridden: boolean;
  updatedAt: string | null;
  updatedByEmail: string | null;
}

export interface PlatformSettingChange {
  id: string;
  key: string;
  /** Falls back to the key for a setting removed in a later release. */
  label: string;
  previousValue: unknown;
  newValue: unknown;
  reset: boolean;
  adminEmail: string;
  note: string | null;
  createdAt: string;
}

export interface SettingChangesQuery {
  key?: string;
  page: number;
  limit: number;
}

export interface SettingChangesPage {
  data: PlatformSettingChange[];
  meta: PaginatedMeta;
}

// ── JSON value shapes ───────────────────────────────────────────────────────

export interface RateLimitValue {
  limit: number;
  windowSeconds: number;
}

export type CreditPackId = 'small' | 'medium' | 'large';

export interface CreditPack {
  id: CreditPackId;
  credits: number;
  /** In cents. */
  priceUsd: number;
}

/** USD per million tokens. */
export interface ModelPrice {
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
}

export type ModelPriceEntry = [prefix: string, price: ModelPrice];
