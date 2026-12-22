import { apiClient } from '@/lib/api-client';
import type { PaginatedMeta } from '@/types/common';
import type {
  PlatformSetting,
  PlatformSettingChange,
  SettingChangesPage,
  SettingChangesQuery,
} from '@/types/platform-settings';

// Keys contain dots, which are path-safe; encoding still guards against anything unexpected.
const settingPath = (key: string) => `/settings/${encodeURIComponent(key)}`;

/** A note is optional; an empty one is left out so the history shows none. */
const withNote = <T extends object>(body: T, note?: string) => {
  const trimmed = note?.trim();
  return trimmed ? { ...body, note: trimmed } : body;
};

export const platformSettingsService = {
  /** Every setting, in registry order. */
  list: () => apiClient.get<PlatformSetting[]>('/settings'),

  /** Validated by the API; live on every server within 15 seconds. */
  update: (key: string, value: unknown, note?: string) =>
    apiClient.patch<PlatformSetting>(settingPath(key), withNote({ value }, note)),

  /** Removes the override. A setting that was never changed is left as it is, with no history entry. */
  reset: (key: string, note?: string) =>
    apiClient.delete<PlatformSetting>(settingPath(key), { body: withNote({}, note) }),

  /** Newest first. Leave out `key` for the history of every setting. */
  changes: async ({ key, page, limit }: SettingChangesQuery): Promise<SettingChangesPage> => {
    const q = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (key) q.set('key', key);
    const { data, meta } = await apiClient.getList<PlatformSettingChange[]>(
      `/settings/changes?${q.toString()}`,
    );
    return { data, meta: meta as unknown as PaginatedMeta };
  },
};
