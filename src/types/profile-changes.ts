import type { PaginatedMeta } from './common';

export const PROFILE_CHANGE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;

export type ProfileChangeStatus = (typeof PROFILE_CHANGE_STATUSES)[number];

export type ProfileField =
  | 'businessName'
  | 'category'
  | 'description'
  | 'businessEmail'
  | 'businessPhone'
  | 'timezone'
  | 'firstName'
  | 'lastName'
  | 'ownerPhone'
  | 'country';

export interface ProfileFieldChange {
  field: ProfileField;
  from: string | null;
  to: string;
  /** Readable form of `to` when it is an id (the category name). */
  label: string | null;
}

export interface ProfileChangeRequest {
  id: string;
  status: ProfileChangeStatus;
  changes: ProfileFieldChange[];
  reason: string;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  business: { id: string; name: string; country: string | null } | null;
  owner: { id: string; name: string; email: string } | null;
  reviewedBy: string | null;
}

export interface ProfileChangePage {
  items: ProfileChangeRequest[];
  meta: PaginatedMeta;
}

export interface ProfileChangeQueryParams {
  status: ProfileChangeStatus | 'all';
  page: number;
  limit: number;
}
