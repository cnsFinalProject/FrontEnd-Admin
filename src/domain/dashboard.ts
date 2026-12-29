// 운영 현황 숫자 정리 · 주인: 진성민
// API-ADM-02 가 꼭 온다고 적은 필드가 빠지면 약속과 다른 응답이다(null 을 돌려주고 api 층이 BAD_RESPONSE 로 던진다). 필드는 있고 값만 null 이면 일부 실패다.
// F-ADM-02: 원본을 못 읽은 값은 0건으로 바꾸지 않는다. 서버가 값을 줬어도 그 서비스가 unavailable 이거나 합계가 맞지 않으면 못 불러옴(null)으로 본다.

import type { ActiveContractStatus, AdminDashboardResponse, Issue, IssueKind, StatusCount } from '../types/operations.ts';
import { isUtcTime } from '../lib/day.ts';
import { hasIssueFields, ISSUE_KINDS, readIssues, uncollectedKinds } from './issue.ts';

/** 확정 62 의 다섯 상태. 순서와 이름은 피그마 02 */
export const ACTIVE_STATUSES: readonly { status: ActiveContractStatus; label: string }[] = [
  { status: 'NEGOTIATING', label: '협상 중' },
  { status: 'SIGNING', label: '서명 대기' },
  { status: 'CONCLUDED', label: '송금 대기' },
  { status: 'DISBURSING', label: '보내는 중' },
  { status: 'REPAYING', label: '상환 중' },
];

export type DashboardView = {
  asOf: string;
  members: number | null;
  active: number | null;
  concluded: number | null;
  distribution: StatusCount[] | null;
  issueCounts: { total: number; delayed: number; failed: number } | null;
  /** 오래된 것부터 받은 만큼. 송금과 문서를 둘 다 못 불러왔으면 null */
  issues: Issue[] | null;
  /** 이상 건을 주는 서비스 가운데 답하지 않은 곳 */
  issueSourcesDown: ('trade' | 'document')[];
  /** 아직 모으지 않아 0건인지 모르는 이상 건의 종류 */
  issueUncollected: IssueKind[];
};

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isCountOrNull = (value: unknown): value is number | null => value === null || isCount(value);

/** 다섯 상태가 하나씩 다 있을 때만. 빠진 상태를 0건으로 채우지 않는다 */
function readDistribution(value: unknown[]): StatusCount[] | null {
  const result: StatusCount[] = [];
  for (const { status } of ACTIVE_STATUSES) {
    const found = value.filter((item) => (item as StatusCount | null)?.status === status) as StatusCount[];
    if (found.length !== 1 || !isCount(found[0].count)) return null;
    result.push({ status, count: found[0].count });
  }
  return result;
}

/** issueSummary 는 {failed, delayed}. 값은 null 일 수 있어도 두 이름은 있어야 한다 */
function isSummary(value: unknown): value is AdminDashboardResponse['issueSummary'] {
  if (value === null) return true;
  if (typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return isCountOrNull(v.failed) && isCountOrNull(v.delayed);
}

const isListOrNull = (value: unknown): value is unknown[] | null => value === null || Array.isArray(value);

/** API-ADM-02 응답을 화면 값으로. 약속한 모양이 아니면 null */
export function readDashboard(raw: unknown): DashboardView | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const v = raw as Record<string, unknown>;
  if (!isUtcTime(v.asOf) || !Array.isArray(v.unavailable)) return null;
  const { members, activeContracts, concludedThisMonth, issueTotalCount: total, issueSummary: summary, statusDistribution, issues: items } = v;
  if (!isCountOrNull(members) || !isCountOrNull(activeContracts) || !isCountOrNull(concludedThisMonth) || !isCountOrNull(total)) return null;
  if (!isSummary(summary) || !isListOrNull(statusDistribution) || !isListOrNull(items) || !(items ?? []).every(hasIssueFields)) return null;
  const down = new Set<unknown>(v.unavailable);

  let active = down.has('contract') ? null : activeContracts;
  let distribution = down.has('contract') || statusDistribution === null ? null : readDistribution(statusDistribution);
  // F-ADM-02 완료 기준: 진행 중 계약 = 다섯 상태의 합. 다르면 어느 쪽도 믿을 수 없다
  if (active !== null && distribution !== null && distribution.reduce((sum, item) => sum + item.count, 0) !== active) {
    active = null;
    distribution = null;
  }

  const issueSourcesDown = (['trade', 'document'] as const).filter((name) => down.has(name));
  const delayed = summary?.delayed ?? null;
  const failed = summary?.failed ?? null;
  // 모르는 종류의 줄은 보이지 않으므로 합계도 말하지 않는다
  const issues = items === null ? null : readIssues(items);
  const shown = (group: 'delayed' | 'failed') => (issues ?? []).filter((issue) => ISSUE_KINDS[issue.issueKind].group === group).length;
  const allRead = issueSourcesDown.length === 0 && issues?.length === items?.length;
  const summed = total !== null && delayed !== null && failed !== null && delayed + failed === total;
  // 목록은 일부만 올 수 있어 건수보다 짧아도 된다. 건수보다 많이 왔거나, 건수는 있는데 한 줄도 없으면 어느 쪽도 믿을 수 없다
  const fits = shown('delayed') <= (delayed ?? 0) && shown('failed') <= (failed ?? 0) && !(items?.length === 0 && total !== 0);

  // 목록에 없어도 서버가 지연으로 센 건이 더 있으면 어느 종류인지 몰라 「모으지 않아요」라고 하지 않는다
  const counts = { delayed, failed };
  const issueUncollected = uncollectedKinds(issues ?? [], issueSourcesDown).filter((kind) => {
    const { group } = ISSUE_KINDS[kind];
    return (counts[group] ?? 0) <= shown(group);
  });

  return {
    asOf: v.asOf,
    members: down.has('user') ? null : members,
    active,
    concluded: down.has('contract') ? null : concludedThisMonth,
    distribution,
    issueCounts: allRead && summed && fits ? { total, delayed, failed } : null,
    issues: issueSourcesDown.length === 2 ? null : issues,
    issueSourcesDown,
    issueUncollected,
  };
}
