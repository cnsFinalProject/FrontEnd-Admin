// 이상 건 목록을 읽고, 기억해 둔 재반환을 그 목록으로 확인한다 · 주인: 진성민
// 화면(ADM03Issues.tsx)에서 떼어 두어 DOM 없이 시험한다.
import { getIssues } from '../../api/issues.ts';
import type { IssueListView } from '../../domain/issueList.ts';
import { confirmReturns, startListRead } from '../../lib/returnRequests.ts';
import type { Issue } from '../../types/operations.ts';

/** read = 이 목록을 읽은 순서, stillHeld = 재반환했는데 이 목록에 그대로 남은 건 */
export type IssuesData = IssueListView & { read: number; stillHeld: Issue | null };

export async function readIssues(): Promise<IssuesData> {
  const read = startListRead();
  const view = await getIssues();
  return { ...view, read, stillHeld: confirmReturns(view, read) };
}
