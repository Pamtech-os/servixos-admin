import type { PaginatedMeta } from './common';

export type BusinessStatusFilter = 'all' | 'active' | 'suspended';

export interface BusinessSubscription {
  plan: string;
  status: string;
  trialEndsAt?: string;
}

export interface ApiBusiness {
  id: string;
  _id: string;
  name: string;
  subdomain: string;
  isSuspended?: boolean;
  suspendedAt?: string;
  /** The admin's reason; never shown to the business. */
  suspensionReason?: string;
  subscription: BusinessSubscription;
  categoryName?: string;
  description?: string;
  timezone?: string;
  /** Every business has one; older records get theirs when the owner first opens Referrals. */
  referralCode?: string;
  ownerFirstName: string;
  ownerLastName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessesPage {
  businesses: ApiBusiness[];
  meta: PaginatedMeta;
}

export interface BusinessesQueryParams {
  page: number;
  limit: number;
  search: string;
  status: BusinessStatusFilter;
}
