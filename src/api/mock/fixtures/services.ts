// 서비스 상태 목업 데이터 · 주인: 진성민
// 응답 시간은 피그마 08, 08b 의 예시 숫자다.
import type { AdminServicesHealthResponse, ServiceStatus } from '../../../types/operations.ts';
import { mockFail } from '../index.ts';
import { currentScenario, downServices, failIfAsked } from './scenario.ts';

export { mockDelay } from './scenario.ts';

const RESPONSE_MS: Record<string, number> = { gateway: 12, user: 38, contract: 46, trade: 62, document: 85, notification: 29, ai: 120, admin: 24 };

function statusOf(name: string, scenario: string): ServiceStatus {
  if (scenario === 'unknown') return 'UNKNOWN';
  if (downServices(scenario).includes(name)) return 'DOWN';
  if (scenario === 'mixed' && name === 'ai') return 'DOWN';
  if ((scenario === 'mixed' || scenario === 'late') && name === 'document') return 'SLOW';
  return 'UP';
}

export function mockServicesHealth(scenario: string = currentScenario(), now: number = Date.now()): AdminServicesHealthResponse {
  failIfAsked(scenario);
  // 운영 현황의 숫자는 오고 맨 위 한 줄만 실패하는 상황
  if (scenario === 'nohealth') mockFail('UPSTREAM_UNAVAILABLE', '서비스 상태를 확인하지 못했어요.', 503);
  const at = new Date(now).toISOString();
  return {
    services: Object.entries(RESPONSE_MS).map(([name, ms]) => {
      const status = statusOf(name, scenario);
      const answered = status === 'UP' || status === 'SLOW';
      return {
        name,
        status,
        responseMs: answered ? (status === 'SLOW' ? 1240 : ms) : null,
        checkedAt: status === 'UNKNOWN' ? null : at,
        since: status === 'UNKNOWN' ? null : new Date(now - 3_600_000).toISOString(),
      };
    }),
    asOf: at,
  };
}
