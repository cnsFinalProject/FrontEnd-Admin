// 처리 이상 건 목업 데이터 · 주인: 진성민
// 모두 지어낸 건이다. 번호와 이유는 피그마 03 의 예시이고, 언제 열어도 지난 시간이 같게 지금 시각에서 계산한다.
import type { Issue } from '../../../types/operations.ts';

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

export function mockIssues(now: number = Date.now()): Issue[] {
  return SEEDS.map(({ no, minutes, ...seed }) => {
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
