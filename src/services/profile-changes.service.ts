import { apiClient } from '@/lib/api-client';
import type { PaginatedMeta } from '@/types/common';
import type {
  ProfileChangePage,
  ProfileChangeQueryParams,
  ProfileChangeRequest,
} from '@/types/profile-changes';

const BASE = '/profile-change-requests';

export const profileChangesService = {
  list: async ({ status, page, limit }: ProfileChangeQueryParams): Promise<ProfileChangePage> => {
    const q = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status !== 'all') q.set('status', status);
    const { data, meta } = await apiClient.getList<ProfileChangeRequest[]>(`${BASE}?${q.toString()}`);
    return { items: data, meta: meta as unknown as PaginatedMeta };
  },

  /** How many requests wait for review, for the sidebar badge. */
  pendingCount: async (): Promise<number> => {
    const { meta } = await apiClient.getList<ProfileChangeRequest[]>(`${BASE}?status=pending&limit=1`);
    return Number(meta?.total ?? 0);
  },

  approve: (id: string, note?: string) =>
    apiClient.patch<ProfileChangeRequest>(`${BASE}/${id}/approve`, note ? { note } : {}),

  reject: (id: string, note: string) =>
    apiClient.patch<ProfileChangeRequest>(`${BASE}/${id}/reject`, { note }),
};
