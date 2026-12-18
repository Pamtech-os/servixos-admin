import { apiClient } from '@/lib/api-client';
import type { PaginatedMeta } from '@/types/common';
import type {
  AdminReferral,
  ReferralSettings,
  ReferralStats,
  ReferralsPage,
  ReferralsQueryParams,
} from '@/types/referrals';

export const referralsService = {
  list: async (params: ReferralsQueryParams): Promise<ReferralsPage> => {
    const q = new URLSearchParams({ page: String(params.page), limit: String(params.limit) });
    if (params.search) q.set('search', params.search);
    if (params.status !== 'all') q.set('status', params.status);
    const { data, meta } = await apiClient.getList<AdminReferral[]>(`/referrals?${q.toString()}`);
    return { data, meta: meta as unknown as PaginatedMeta };
  },

  stats: () => apiClient.get<ReferralStats>('/referrals/stats'),

  settings: () => apiClient.get<ReferralSettings>('/referrals/settings'),

  /** New values apply only to referrals made from now on. */
  updateSettings: (patch: Partial<ReferralSettings>) =>
    apiClient.patch<ReferralSettings>('/referrals/settings', patch),

  void: (id: string) => apiClient.patch<void>(`/referrals/${id}/void`, {}),

  reinstate: (id: string) => apiClient.patch<void>(`/referrals/${id}/reinstate`, {}),
};
