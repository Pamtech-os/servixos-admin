import { apiClient } from '@/lib/api-client';
import type { PaginatedMeta } from '@/types/common';
import type {
  AppAccess,
  AppChannel,
  AppPortal,
  AppSwitchChange,
  AppSwitchChangesPage,
  AppSwitchChangesQuery,
  ChannelSwitchInput,
  ModuleSwitchInput,
} from '@/types/app-access';

/** Empty texts are left out, so the API stores no notice and the history shows no note. */
const clean = <T extends { notice?: string; note?: string }>(input: T): T => {
  const notice = input.notice?.trim();
  const note = input.note?.trim();
  return { ...input, notice: notice || undefined, note: note || undefined };
};

export const appAccessService = {
  /** Every switch: both apps, each portal on each app, and each module. */
  get: () => apiClient.get<AppAccess>('/app-access'),

  /** The whole web or mobile app, for both portals. */
  setChannel: (channel: AppChannel, input: ChannelSwitchInput) =>
    apiClient.patch<AppAccess>(`/app-access/channels/${channel}`, clean(input)),

  /** One portal on one app. */
  setPortal: (portal: AppPortal, channel: AppChannel, input: ChannelSwitchInput) =>
    apiClient.patch<AppAccess>(`/app-access/portals/${portal}/channels/${channel}`, clean(input)),

  /** One module of a portal, on the channels given (both by default). */
  setModule: (portal: AppPortal, module: string, input: ModuleSwitchInput) =>
    apiClient.patch<AppAccess>(
      `/app-access/portals/${portal}/modules/${encodeURIComponent(module)}`,
      clean(input),
    ),

  /** Newest first. Leave out `portal` for every change. */
  changes: async ({ portal, page, limit }: AppSwitchChangesQuery): Promise<AppSwitchChangesPage> => {
    const q = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (portal) q.set('portal', portal);
    const { data, meta } = await apiClient.getList<AppSwitchChange[]>(
      `/app-access/changes?${q.toString()}`,
    );
    return { data, meta: meta as unknown as PaginatedMeta };
  },
};
