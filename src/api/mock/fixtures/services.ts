// 서비스 상태 목업 데이터 · 주인: 진성민
// 응답 시간은 피그마 08, 08b 의 예시 숫자다.
import type { AdminServicesHealthResponse, ServiceStatus } from '../../../types/operations.ts';
import { mockFail } from '../index.ts';
import { currentScenario, downServices, failIfAsked } from './scenario.ts';

export { mockDelay } from './scenario.ts';

const RESPONSE_MS: Record<string, number> = { gateway: 12, user: 38, contract: 46, trade: 62, document: 85, notification: 29, ai: 120, admin: 24 };

/** 한 번 받은 뒤로는 계속 실패하는 상황. 90초가 지나면 화면이 모두 「확인 전」이 되는지 본다 */
let answered = false;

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
  if (scenario === 'stale' && answered) mockFail('UPSTREAM_UNAVAILABLE', '서비스 상태를 확인하지 못했어요.', 503);
  answered = true;
  const at = new Date(now).toISOString();
  return {
    services: Object.entries(RESPONSE_MS).map(([name, ms]) => {
      const status = statusOf(name, scenario);
      const hasTime = status === 'UP' || status === 'SLOW';
      return {
        name,
        status,
        responseMs: hasTime ? (status === 'SLOW' ? 1240 : ms) : null,
        checkedAt: status === 'UNKNOWN' ? null : at,
        since: status === 'UNKNOWN' ? null : new Date(now - 3_600_000).toISOString(),
      };
    }),
    asOf: at,
    grafana: mockGrafana(scenario, now),
  };
}

/** 주소는 모두 지어낸 것이다(example.com) */
function mockGrafana(scenario: string, now: number): AdminServicesHealthResponse['grafana'] {
  if (scenario === 'nolink') return null;
  const linkUrl = 'https://grafana.example.com/d/baroborrow';
  if (scenario === 'nografana') return { embedUrl: null, expiresAt: null, linkUrl };
  return { embedUrl: 'https://grafana.example.com/embed/baroborrow', expiresAt: new Date(now + 15 * 60_000).toISOString(), linkUrl };
}
