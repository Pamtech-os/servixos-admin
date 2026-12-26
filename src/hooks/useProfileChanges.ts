import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { profileChangesService } from '@/services/profile-changes.service';
import type { ProfileChangeQueryParams } from '@/types/profile-changes';

const KEY = 'profile-change-requests';
const PENDING_COUNT_KEY = [KEY, 'pending-count'] as const;
const PENDING_POLL_MS = 60_000;

export function useProfileChanges(params: ProfileChangeQueryParams) {
  return useQuery({
    queryKey: [KEY, params],
    queryFn: () => profileChangesService.list(params),
    placeholderData: (prev) => prev,
    staleTime: 15_000,
  });
}

export function usePendingProfileChangeCount(enabled: boolean) {
  return useQuery({
    queryKey: PENDING_COUNT_KEY,
    queryFn: profileChangesService.pendingCount,
    enabled,
    refetchInterval: PENDING_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

export function useReviewProfileChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, approve, note }: { id: string; approve: boolean; note: string }) =>
      approve
        ? profileChangesService.approve(id, note.trim() || undefined)
        : profileChangesService.reject(id, note.trim()),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [KEY] });
    },
  });
}
