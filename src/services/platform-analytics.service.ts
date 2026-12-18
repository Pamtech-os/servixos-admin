import { apiClient } from '@/lib/api-client';
import type {
  MetricsRange,
  PlatformFeatures,
  PlatformHealth,
  PlatformSummary,
  PlatformTraffic,
} from '@/types/platform-analytics';

const BASE = '/platform-analytics';

export const platformAnalyticsService = {
  summary: () => apiClient.get<PlatformSummary>(`${BASE}/summary`),

  health: () => apiClient.get<PlatformHealth>(`${BASE}/health`),

  traffic: (range: MetricsRange) =>
    apiClient.get<PlatformTraffic>(`${BASE}/traffic?range=${range}`),

  features: (range: MetricsRange) =>
    apiClient.get<PlatformFeatures>(`${BASE}/features?range=${range}`),
};
