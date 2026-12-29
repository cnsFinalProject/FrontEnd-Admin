// 이상 건 목록 정리 · 주인: 진성민
// F-ADM-06, API-ADM-06. 답하지 않은 서비스의 종류는 0건이 아니라 「못 불러옴」(null)이다.

import type { Issue, IssueKind } from '../types/operations.ts';
import { isUtcTime } from '../lib/day.ts';
import { hasIssueFields, ISSUE_KINDS, readIssues, uncollectedKinds } from './issue.ts';

export type IssueListView = {
  asOf: string;
  /** 오래된 것부터 */
  issues: Issue[];
  sourcesDown: ('trade' | 'document')[];
  /** 전체 건수. 일부라도 못 받았거나 건수가 맞지 않으면 null */
  total: number | null;
  /** 서버가 센 건수보다 적게 받았거나 모르는 종류라 뺀 줄의 수 */
  missing: number;
  /** 서버가 센 건수가 받은 줄보다 적음. 어느 쪽이 맞는지 모른다 */
  mismatch: boolean;
  /** 아직 모으지 않아 0건인지 모르는 종류 */
  uncollected: IssueKind[];
};

/** API-ADM-06 응답을 화면 값으로. 명세의 필드가 하나라도 빠지면 null */
export function readIssueList(raw: unknown): IssueListView | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const v = raw as Record<string, unknown>;
  if (!Array.isArray(v.items) || !Array.isArray(v.unavailable)) return null;
  if (!isUtcTime(v.asOf)) return null;
  if (!Number.isSafeInteger(v.totalCount) || (v.totalCount as number) < 0) return null;
  if (!v.items.every(hasIssueFields)) return null;
  const unavailable: unknown[] = v.unavailable;
  const issues = readIssues(v.items);
  const sourcesDown = (['trade', 'document'] as const).filter((name) => unavailable.includes(name));
  const missing = Math.max(v.totalCount as number, v.items.length) - issues.length;
  const mismatch = (v.totalCount as number) < v.items.length;
  const total = sourcesDown.length === 0 && missing === 0 && !mismatch ? issues.length : null;
  return { asOf: v.asOf, issues, sourcesDown, total, missing, mismatch, uncollected: uncollectedKinds(issues, sourcesDown) };
}

/** 받은 줄에 없는 종류를 0건이라고 할 수 없는 목록. 못 읽은 줄이 있거나 건수가 맞지 않는다 */
export function isZeroUnknown(view: Pick<IssueListView, 'missing' | 'mismatch'>): boolean {
  return view.missing > 0 || view.mismatch;
}

/** 한 종류의 건수. 그 서비스가 답하지 않았으면 null */
export function countOfKind(view: IssueListView, kind: IssueKind): number | null {
  if (view.sourcesDown.includes(ISSUE_KINDS[kind].source)) return null;
  return view.issues.filter((issue) => issue.issueKind === kind).length;
}

/** 지연과 실패 건수(확정 42). 섞인 종류 하나라도 못 받았으면 null */
export function countOfGroup(view: IssueListView, group: 'delayed' | 'failed'): number | null {
  let sum = 0;
  for (const kind of Object.keys(ISSUE_KINDS) as IssueKind[]) {
    if (ISSUE_KINDS[kind].group !== group) continue;
    const count = countOfKind(view, kind);
    if (count === null) return null;
    sum += count;
  }
  return sum;
}
