// 운영 화면 목업 상황 고르기 · 주인: 진성민
// 검색칸이 없는 화면이라 주소 뒤에 ?mock=이름 을 붙여 상황을 고른다. 목업 빌드에만 들어간다.
import { endSession } from '../../../lib/session.ts';
import { MOCK_DELAY_MS, mockFail } from '../index.ts';

export function currentScenario(): string {
  return new URLSearchParams(globalThis.location?.search ?? '').get('mock') ?? '';
}

export function mockDelay(scenario: string = currentScenario()): number {
  return scenario === 'slow' ? 3000 : MOCK_DELAY_MS;
}

/** 화면 전체가 실패하는 상황 */
export function failIfAsked(scenario: string): void {
  if (scenario === 'down') mockFail('UPSTREAM_UNAVAILABLE', '관리자 서비스가 답하지 않아요.', 503);
  if (scenario === 'forbid') mockFail('FORBIDDEN', '권한이 없어요.', 403);
  if (scenario === 'offline') mockFail('NETWORK_ERROR', '서버에 연결하지 못했어요.', 0);
  if (scenario === 'expire') {
    endSession('expired');
    mockFail('SESSION_ENDED', '로그인 시간이 끝났어요. 다시 로그인해 주세요.', 401);
  }
}

const DOWN: Record<string, string[]> = {
  user: ['user'],
  contract: ['contract'],
  trade: ['trade'],
  document: ['document'],
  all: ['user', 'contract', 'trade', 'document'],
};

/** ?mock=user 처럼 답하지 않는 서비스 */
export function downServices(scenario: string): string[] {
  return DOWN[scenario] ?? [];
}
