// 서비스 상태를 30초마다 새로 받는 훅 · 주인: 진성민
// admin-service 가 30초마다 확인하므로(확정 48) 화면도 같은 간격으로 받는다. 운영 현황 맨 위 한 줄과 서비스 상태 화면이 함께 쓴다.
import { useQuery } from '@tanstack/react-query';
import { getServicesHealth } from '../../api/services.ts';
import { settleHealth, type HealthView } from '../../domain/service.ts';
import { LIVE_QUERY } from '../../lib/liveQuery.ts';
import type { ApiError } from '../../types/index.ts';

export const HEALTH_INTERVAL_MS = 30_000;

export function useServicesHealth() {
  const query = useQuery<HealthView, ApiError>({
    queryKey: ['services-health'],
    queryFn: getServicesHealth,
    ...LIVE_QUERY,
    refetchInterval: HEALTH_INTERVAL_MS,
    // 다른 탭에 있다가 돌아오면 다음 30초를 기다리지 않는다
    refetchOnWindowFocus: true,
  });
  return {
    ...query,
    health: query.data ? settleHealth(query.data, query.dataUpdatedAt, query.isError ? query.errorUpdatedAt : null) : undefined,
  };
}
