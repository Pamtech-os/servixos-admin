import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { platformAnalyticsService } from '@/services/platform-analytics.service';
import type { MetricsRange } from '@/types/platform-analytics';

const ONE_MINUTE = 60_000;

export const usePlatformSummary = () =>
  useQuery({
    queryKey: ['platform-summary'],
    queryFn: platformAnalyticsService.summary,
    staleTime: ONE_MINUTE,
    refetchInterval: ONE_MINUTE,
  });

/** Polled every 30s so an outage shows up while the page is open. */
export const usePlatformHealth = () =>
  useQuery({
    queryKey: ['platform-health'],
    queryFn: platformAnalyticsService.health,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

export const usePlatformTraffic = (range: MetricsRange) =>
  useQuery({
    queryKey: ['platform-traffic', range],
    queryFn: () => platformAnalyticsService.traffic(range),
    staleTime: ONE_MINUTE,
    refetchInterval: ONE_MINUTE,
    placeholderData: keepPreviousData,
  });

export const usePlatformFeatures = (range: MetricsRange) =>
  useQuery({
    queryKey: ['platform-features', range],
    queryFn: () => platformAnalyticsService.features(range),
    staleTime: 2 * ONE_MINUTE,
    placeholderData: keepPreviousData,
  });
