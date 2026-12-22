import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { platformSettingsService } from '@/services/platform-settings.service';
import type { PlatformSetting, SettingChangesQuery } from '@/types/platform-settings';

const SETTINGS_KEY = 'platform-settings';
const SETTING_CHANGES_KEY = 'platform-setting-changes';

/** Servers pick a change up within 15 seconds, so a 30-second cache never hides one for long. */
export const usePlatformSettings = (enabled = true) =>
  useQuery({
    queryKey: [SETTINGS_KEY],
    queryFn: platformSettingsService.list,
    staleTime: 30_000,
    enabled,
  });

export const useSettingChanges = (params: SettingChangesQuery, enabled = true) =>
  useQuery({
    queryKey: [SETTING_CHANGES_KEY, params],
    queryFn: () => platformSettingsService.changes(params),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled,
  });

/**
 * Swaps the saved setting into the cached list. Every other entry keeps its identity, so only
 * the card that changed re-renders. Every cached history page is marked stale.
 */
const applySaved = (qc: QueryClient, saved: PlatformSetting) => {
  qc.setQueryData<PlatformSetting[]>([SETTINGS_KEY], (list) =>
    list?.map((s) => (s.key === saved.key ? saved : s)),
  );
  return qc.invalidateQueries({ queryKey: [SETTING_CHANGES_KEY] });
};

export const useUpdateSetting = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value, note }: { key: string; value: unknown; note?: string }) =>
      platformSettingsService.update(key, value, note),
    onSuccess: (saved) => applySaved(qc, saved),
  });
};

export const useResetSetting = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, note }: { key: string; note?: string }) =>
      platformSettingsService.reset(key, note),
    onSuccess: (saved) => applySaved(qc, saved),
  });
};
