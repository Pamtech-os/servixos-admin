import type { PaginatedMeta } from './common';

export type ReferralStatus = 'pending' | 'qualified' | 'rewarded' | 'void' | 'expired';
export type ReferralStatusFilter = ReferralStatus | 'all';
export type ReferralVoidReason = 'self_referral' | 'payment_reversed' | 'admin';

/** Amounts are in the currency's minor unit (980 = $9.80); currency is lowercase, as Stripe sends it. */
export interface ReferralMoneyTotal {
  currency: string;
  amount: number;
  count: number;
}

export interface ReferralCredit {
  amount: number;
  currency: string;
  stripeInvoiceId: string;
  stripeBalanceTransactionId: string;
  appliedAt: string;
}

export interface AdminReferral {
  id: string;
  code: string;
  status: ReferralStatus;
  referrer: { id: string; name: string };
  referee: { id: string; name: string };
  refereeDiscountPercent: number;
  referrerRewardPercent: number;
  refereeDiscount: ReferralCredit | null;
  referrerReward: ReferralCredit | null;
  qualifiedAt: string | null;
  rewardAvailableAt: string | null;
  expiresAt: string | null;
  voidReason: ReferralVoidReason | null;
  voidedAt: string | null;
  createdAt: string;
}

export interface ReferralsPage {
  data: AdminReferral[];
  meta: PaginatedMeta;
}

export interface ReferralsQueryParams {
  page: number;
  limit: number;
  search: string;
  status: ReferralStatusFilter;
}

export interface ReferralStats {
  byStatus: Record<ReferralStatus | 'total', number>;
  /** (qualified + rewarded) / total, 0–1. */
  conversionRate: number;
  referrerRewards: ReferralMoneyTotal[];
  refereeDiscounts: ReferralMoneyTotal[];
  topReferrers: { businessId: string; name: string; total: number; paying: number; rewarded: number }[];
}

export interface ReferralSettings {
  enabled: boolean;
  refereeDiscountPercent: number;
  referrerRewardPercent: number;
  holdDays: number;
  rewardExpiryDays: number;
  maxRewardsPerYear: number;
}
