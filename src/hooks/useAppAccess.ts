import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appAccessService } from '@/services/app-access.service';
import type {
  AppAccess,
  AppChannel,
  AppPortal,
  AppSwitchChangesQuery,
  ChannelSwitchInput,
  ModuleSwitchInput,
} from '@/types/app-access';

const APP_ACCESS_KEY = 'app-access';
const APP_ACCESS_CHANGES_KEY = 'app-access-changes';

export const useAppAccess = (enabled = true) =>
  useQuery({
    queryKey: [APP_ACCESS_KEY],
    queryFn: appAccessService.get,
    staleTime: 15_000,
    enabled,
  });

export const useAppSwitchChanges = (params: AppSwitchChangesQuery, enabled = true) =>
  useQuery({
    queryKey: [APP_ACCESS_CHANGES_KEY, params],
    queryFn: () => appAccessService.changes(params),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled,
  });

export type SwitchChange =
  | { kind: 'channel'; channel: AppChannel; input: ChannelSwitchInput }
  | { kind: 'portal'; portal: AppPortal; channel: AppChannel; input: ChannelSwitchInput }
  | { kind: 'module'; portal: AppPortal; module: string; input: ModuleSwitchInput };

const send = (change: SwitchChange) => {
  switch (change.kind) {
    case 'channel':
      return appAccessService.setChannel(change.channel, change.input);
    case 'portal':
      return appAccessService.setPortal(change.portal, change.channel, change.input);
    case 'module':
      return appAccessService.setModule(change.portal, change.module, change.input);
  }
};

/** Every switch call answers with the full state, which replaces the cache. */
export const useSetAppSwitch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (state) => {
      qc.setQueryData<AppAccess>([APP_ACCESS_KEY], state);
      return qc.invalidateQueries({ queryKey: [APP_ACCESS_CHANGES_KEY] });
    },
  });
};
