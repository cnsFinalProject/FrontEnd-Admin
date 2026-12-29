// 처리 이상 건 규칙 · 주인: 진성민
// F-ADM-06, API-ADM-06 Issue. 종류는 네 가지이고 지연 = 확인 중 + 은행 점검 대기, 실패 = 반환 보류 + 문서 PDF 실패(확정 42).

import { isUtcTime } from '../lib/day.ts';
import type { Issue, IssueKind } from '../types/operations.ts';
import type { StatusTone } from '../ui/theme.ts';

export type IssueKindView = {
  label: string;
  tone: StatusTone;
  group: 'delayed' | 'failed';
  /** 이 종류를 주는 서비스. 답하지 않으면 이 종류는 0건이 아니라 못 불러옴이다 */
  source: 'trade' | 'document';
};

/** 순서는 피그마 03 걸러보기 칩 */
export const ISSUE_KINDS: Record<IssueKind, IssueKindView> = {
  DELAYED: { label: '확인 중', tone: 'blue', group: 'delayed', source: 'trade' },
  RETURN_HELD: { label: '반환 보류', tone: 'red', group: 'failed', source: 'trade' },
  BANK_MAINTENANCE_WAIT: { label: '은행 점검 대기', tone: 'blue', group: 'delayed', source: 'trade' },
  DOCUMENT_FAILED: { label: '문서 PDF 실패', tone: 'red', group: 'failed', source: 'document' },
};

/**
 * trade 가 아직 모으지 않는 종류. INT-TR-06 은 반환 보류와 30분 넘게 확인 중인 송금(3.5.9, trade-service #71)을 준다. 0건을 「없음」이라고 하지 않고 「아직 모으지 않아요」로 보인다.
 * 그 작업이 끝나면 그 줄만 지운다. 여기 있어도 서버가 준 건은 그대로 보인다
 */
const NOT_COLLECTED: readonly IssueKind[] = [
  'BANK_MAINTENANCE_WAIT', // WBS 3.6.8
];

export const NOT_COLLECTED_TEXT = '아직 모으지 않아요';

/** 아직 모으지 않아 0건인지 말할 수 없는 종류. 받은 건이 있으면 모으기 시작한 것이고, 서비스가 답하지 않았으면 「못 불러옴」이 먼저다 */
export function uncollectedKinds(issues: readonly Issue[], sourcesDown: readonly string[], notCollected: readonly IssueKind[] = NOT_COLLECTED): IssueKind[] {
  return notCollected.filter((kind) => !sourcesDown.includes(ISSUE_KINDS[kind].source) && !issues.some((issue) => issue.issueKind === kind));
}

export function isGroupUncollected(uncollected: readonly IssueKind[], group: IssueKindView['group']): boolean {
  return uncollected.some((kind) => ISSUE_KINDS[kind].group === group);
}

/** 「확인 중, 은행 점검 대기」. 화면의 종류 순서대로 */
export function kindNames(has: (kind: IssueKind) => boolean): string {
  return (Object.keys(ISSUE_KINDS) as IssueKind[]).filter(has).map((kind) => ISSUE_KINDS[kind].label).join(', ');
}

/** 0건일 때의 글. 확인 중은 30분이 넘어야 목록에 와서, 기준 없이 「확인 중 건이 없어요」라고 하면 방금 접수한 재반환도 없다고 읽힌다 */
export function noneText(has: (kind: IssueKind) => boolean): string {
  const names = kindNames(has);
  if (names === ISSUE_KINDS.DELAYED.label) return '30분 넘게 확인 중인 건이 없어요';
  return `${names.replace(ISSUE_KINDS.DELAYED.label, '30분 넘게 확인 중')} 건이 없어요`;
}

/** 문서번호 앞 글자(기능명세 용어집 「문서번호」) */
const DOCUMENT_NAMES: Record<string, string> = { L: '차용증', R: '영수증', P: '완납 확인서', H: '거래 내역 증명서' };

/** 종류 아래 작은 글. Issue 에 문서 종류가 따로 없어 문서번호 앞 글자로 안다 */
export function issueSubject(issue: Pick<Issue, 'type' | 'docNo'>): string {
  if (issue.type === 'TRANSFER') return '대여 송금';
  if (issue.type === 'REPAYMENT') return '갚기';
  return DOCUMENT_NAMES[issue.docNo?.split('-')[0] ?? ''] ?? '문서';
}

export function issueNumber(issue: Pick<Issue, 'type' | 'docNo' | 'requestNo'>): string | null {
  return (issue.type === 'DOCUMENT' ? issue.docNo : issue.requestNo) || null;
}

const TYPES_OF_KIND: Record<IssueKind, readonly string[]> = {
  DELAYED: ['TRANSFER', 'REPAYMENT'],
  RETURN_HELD: ['TRANSFER', 'REPAYMENT'],
  BANK_MAINTENANCE_WAIT: ['TRANSFER', 'REPAYMENT'],
  DOCUMENT_FAILED: ['DOCUMENT'],
};

const isKnownKind = (kind: string): kind is IssueKind => Object.hasOwn(TYPES_OF_KIND, kind);

/**
 * 공통 데이터 정의 Issue 의 필드가 모두 있는지. 하나라도 빠지면 약속과 다른 응답이다.
 * null 은 명세가 허용한 자리만 받는다: 문서면 requestNo, 송금이면 docNo 와 contractId.
 * since 와 elapsedSeconds 는 없어도 받는다(반환 보류의 since 가 없을 수 있다. 12.28 최다인). 한 줄의 시각 때문에 목록 전체를 못 보게 하지 않고 readIssues 가 그 칸만 비운다.
 * 종류와 대상이 어긋나도 받지 않는다. 문서번호를 송금 번호로 재반환하는 일을 막는다.
 */
export function hasIssueFields(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const document = v.type === 'DOCUMENT';
  return (
    (typeof v.issueId === 'string' || Number.isSafeInteger(v.issueId)) &&
    typeof v.type === 'string' &&
    typeof v.issueKind === 'string' &&
    (!isKnownKind(v.issueKind) || TYPES_OF_KIND[v.issueKind].includes(v.type)) &&
    Number.isSafeInteger(v.targetId) &&
    (typeof v.requestNo === 'string' || (document && v.requestNo === null)) &&
    (typeof v.docNo === 'string' || (!document && v.docNo === null)) &&
    (Number.isSafeInteger(v.contractId) || (!document && v.contractId === null)) &&
    typeof v.status === 'string' &&
    typeof v.reason === 'string' &&
    (v.since === undefined || v.since === null || typeof v.since === 'string') &&
    (v.elapsedSeconds === undefined || v.elapsedSeconds === null || (typeof v.elapsedSeconds === 'number' && v.elapsedSeconds >= 0))
  );
}

/** 이 화면이 아는 종류인지. 필드는 다 있는데 새 종류면 이 줄만 빼고 「일부만 보여요」로 알린다 */
export function isKnownIssue(value: unknown): value is Issue {
  return hasIssueFields(value) && isKnownKind((value as Issue).issueKind);
}

/**
 * 아는 종류만 오래된 것부터. 받은 배열은 그대로 둔다.
 * since 가 없거나 읽지 못하면 null 로 바꿔 「—」로 보이고, 언제부터인지 몰라 묻히지 않게 맨 위에 둔다
 */
export function readIssues(items: readonly unknown[]): Issue[] {
  const start = (issue: Issue) => (issue.since === null ? 0 : Date.parse(issue.since));
  return items
    .filter(isKnownIssue)
    .map((issue) => ({ ...issue, since: isUtcTime(issue.since) ? issue.since : null, elapsedSeconds: issue.elapsedSeconds ?? null }))
    .sort((a, b) => start(a) - start(b));
}
