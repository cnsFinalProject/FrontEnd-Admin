// 서비스 상태를 30초마다 새로 받는 훅 · 주인: 진성민
// admin-service 가 30초마다 확인하므로(확정 48) 화면도 같은 간격으로 받는다. 운영 현황 맨 위 한 줄과 서비스 상태 화면이 함께 쓴다.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { getServicesHealth } from '../../api/services.ts';
import { asUnknown, isStaleAt, type HealthView } from '../../domain/service.ts';
import { LIVE_QUERY } from '../../lib/liveQuery.ts';
import type { ApiError } from '../../types/index.ts';

export const HEALTH_INTERVAL_MS = 30_000;

/** 받은 지 90초가 지났는지 보는 간격 */
const STALE_CHECK_MS = 5_000;

export function useServicesHealth() {
  const query = useQuery<HealthView, ApiError>({
    queryKey: ['services-health'],
    queryFn: getServicesHealth,
    ...LIVE_QUERY,
    refetchInterval: HEALTH_INTERVAL_MS,
    // 다른 탭에 있다가 돌아오면 다음 30초를 기다리지 않는다
    refetchOnWindowFocus: true,
  });
  const receivedAt = query.dataUpdatedAt;
  /** 90초를 넘긴 응답의 받은 시각 */
  const [staleOf, setStaleOf] = useState<number | null>(null);

  // 실패를 기다리지 않고 지금 시각으로 잰다. 새 답이 오래 걸리거나, 숨은 탭이나 잠든 PC 에서 돌아온 때도 옛 「정상」이 남지 않는다
  useEffect(() => {
    if (receivedAt === 0) return;
    const check = () => isStaleAt(receivedAt, Date.now()) && setStaleOf(receivedAt);
    const timer = setInterval(check, STALE_CHECK_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [receivedAt]);

  const isStale = receivedAt !== 0 && staleOf === receivedAt;
  return { ...query, isStale, health: query.data && isStale ? asUnknown(query.data) : query.data };
}
