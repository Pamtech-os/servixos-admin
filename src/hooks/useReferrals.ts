import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { referralsService } from '@/services/referrals.service';
import type { ReferralSettings, ReferralsQueryParams } from '@/types/referrals';

const REFERRALS_KEY = 'referrals';
const REFERRAL_STATS_KEY = 'referral-stats';
const REFERRAL_SETTINGS_KEY = 'referral-settings';

export const useReferrals = (params: ReferralsQueryParams) =>
  useQuery({
    queryKey: [REFERRALS_KEY, params],
    queryFn: () => referralsService.list(params),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

export const useReferralStats = () =>
  useQuery({
    queryKey: [REFERRAL_STATS_KEY],
    queryFn: referralsService.stats,
    staleTime: 30_000,
  });

export const useReferralSettings = () =>
  useQuery({
    queryKey: [REFERRAL_SETTINGS_KEY],
    queryFn: referralsService.settings,
  });

export const useUpdateReferralSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<ReferralSettings>) => referralsService.updateSettings(patch),
    onSuccess: (terms) => qc.setQueryData([REFERRAL_SETTINGS_KEY], terms),
  });
};

/** Voids or reinstates a referral, then refetches the list and the figures. */
export const useReferralAction = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'void' | 'reinstate' }) =>
      referralsService[action](id),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: [REFERRALS_KEY] }),
        qc.invalidateQueries({ queryKey: [REFERRAL_STATS_KEY] }),
      ]),
  });
};
