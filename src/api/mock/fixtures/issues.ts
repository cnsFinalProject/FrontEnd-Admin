// 처리 이상 건 목업 데이터 · 주인: 진성민
// 모두 지어낸 건이다. 거래(transfers.ts), 계약(contracts.ts) 목업에 같은 번호가 있다(issues.test.ts). 번호와 이유는 피그마 03 의 예시이고, 언제 열어도 지난 시간이 같게 지금 시각에서 계산한다.
import { ISSUE_KINDS } from '../../../domain/issue.ts';
import { getSession } from '../../../lib/session.ts';
import type { AdminIssueListResponse, Issue, ReturnRetryResponse } from '../../../types/operations.ts';
import { mockFail } from '../index.ts';
import { currentScenario, downServices, failIfAsked } from './scenario.ts';

export { mockDelay } from './scenario.ts';

const MINUTE = 60;

type Seed = Pick<Issue, 'type' | 'issueKind' | 'targetId' | 'reason'> & { no: string; minutes: number };

const SEEDS: Seed[] = [
  { type: 'DOCUMENT', issueKind: 'DOCUMENT_FAILED', targetId: 7018, no: 'L-20261218-0018', minutes: 26 * 60, reason: '3번 다시 만들었지만 모두 실패했어요' },
  { type: 'TRANSFER', issueKind: 'RETURN_HELD', targetId: 5201, no: 'T-20261219-0201', minutes: 3 * 60 + 12, reason: '입금도 반환도 거절돼 돈이 약정계좌에 있어요' },
  { type: 'TRANSFER', issueKind: 'DELAYED', targetId: 5412, no: 'T-20261219-0412', minutes: 47, reason: '은행 답을 아직 못 받았어요' },
  { type: 'REPAYMENT', issueKind: 'DELAYED', targetId: 5388, no: 'T-20261219-0388', minutes: 34, reason: '은행 답을 아직 못 받았어요' },
  { type: 'REPAYMENT', issueKind: 'BANK_MAINTENANCE_WAIT', targetId: 5431, no: 'T-20261219-0431', minutes: 12, reason: '받는 은행이 점검 중이에요' },
];

const STATUS: Record<Issue['issueKind'], string> = {
  DELAYED: 'PROCESSING',
  RETURN_HELD: 'RETURN_HELD',
  BANK_MAINTENANCE_WAIT: 'PROCESSING',
  DOCUMENT_FAILED: 'FAILED',
};

/** 재반환해서 목록에서 빠진 송금. 새로 고치면 처음으로 돌아간다 */
const returned = new Set<number>();

/** 거래 목업이 재반환 뒤의 상태를 맞춘다 */
export function isMockReturned(transferId: number): boolean {
  return returned.has(transferId);
}

/** ?mock=held 는 확인 중과 은행 점검 대기 없이 반환 보류와 문서 PDF 실패만 온 모습. 반환 보류는 멈춘 시각도 없다 */
export function mockIssues(now: number = Date.now(), scenario: string = ''): Issue[] {
  if (scenario === 'empty') return [];
  if (scenario === 'held') {
    return mockIssues(now)
      .filter((issue) => ISSUE_KINDS[issue.issueKind].group === 'failed')
      .map((issue) => (issue.issueKind === 'RETURN_HELD' ? { ...issue, since: null, elapsedSeconds: null } : issue));
  }
  return SEEDS.filter((seed) => !returned.has(seed.targetId)).map(({ no, minutes, ...seed }) => {
    const document = seed.type === 'DOCUMENT';
    return {
      ...seed,
      issueId: `${seed.type}-${seed.targetId}`,
      requestNo: document ? null : no,
      docNo: document ? no : null,
      contractId: document ? 3018 : null,
      status: STATUS[seed.issueKind],
      since: new Date(now - minutes * MINUTE * 1000).toISOString(),
      elapsedSeconds: minutes * MINUTE,
    };
  });
}

export function mockIssueList(scenario: string = currentScenario(), now: number = Date.now()): AdminIssueListResponse {
  failIfAsked(scenario);
  const down = downServices(scenario).filter((name) => name === 'trade' || name === 'document');
  const items = mockIssues(now, scenario).filter((issue) => !down.includes(ISSUE_KINDS[issue.issueKind].source));
  return { items, totalCount: items.length, unavailable: down, asOf: new Date(now).toISOString() };
}

/** 재반환 결과. ?mock=retry-... 로 고르고, 없으면 접수되고 목록에서 빠진다 */
export function mockRetryReturn(transferId: number, reason: string, scenario: string = currentScenario()): ReturnRetryResponse {
  if (getSession()?.operator.role !== 'ADMIN' || scenario === 'retry-forbid') mockFail('FORBIDDEN', '권한이 없어요.', 403);
  if (reason.trim().length < 1 || reason.length > 200) mockFail('VALIDATION_FAILED', '이유를 확인해 주세요.', 400);
  if (scenario === 'retry-audit') mockFail('AUDIT_LOG_FAILED', '기록을 저장하지 못했어요.', 503);
  if (scenario === 'retry-refused' || scenario === 'retry-unknown') {
    const result = scenario === 'retry-refused' ? 'NOT_ACCEPTED' : 'UNKNOWN';
    throw { code: 'UPSTREAM_UNAVAILABLE', message: '송금 서비스가 답하지 않아요.', status: 503, details: { result } };
  }
  if (scenario === 'retry-timeout') mockFail('TIMEOUT', '응답이 늦어요.', 0);
  const held = mockIssues().some((issue) => issue.issueKind === 'RETURN_HELD' && issue.targetId === transferId);
  if (scenario !== 'retry-held') returned.add(transferId);
  if (!held || scenario === 'retry-done') mockFail('INVALID_STATE', '지금은 재반환할 수 없는 건이에요.', 409);
  return { status: 'ACCEPTED' };
}
