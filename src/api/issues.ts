// 처리 이상 건 · 주인: 진성민
// API-ADM-06, API-ADM-13(API 명세 초안 v0.6.67), F-ADM-06, F-TR-23. 목록 조회는 기록을 남기지 않고, 재반환은 서버가 먼저 기록한다.
import { readIssueList, type IssueListView } from '../domain/issueList.ts';
import type { AdminIssueListResponse, ReturnRetryResponse } from '../types/operations.ts';
import { apiError, request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

/** 종류를 고르지 않고 모두 받는다. 화면의 칩은 issueKind 로 거르고, query type 은 송금과 문서까지만 나눈다 */
export async function getIssues(): Promise<IssueListView> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/issues.ts').then(({ mockIssueList, mockDelay }) => mockCall(() => mockIssueList(), mockDelay()))
    : await request<AdminIssueListResponse>('/admin/issues');
  const view = readIssueList(result);
  if (!view) throw apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', 200);
  return view;
}

/**
 * 재반환. 한 번만 보내고 저절로 다시 보내지 않는다(401 뒤 토큰을 바꿔 보내는 것은 서버가 실행하기 전이라 괜찮다).
 * 202 가 아니거나, 202 라도 ACCEPTED 가 아니면 접수됐다고 하지 않는다.
 */
export async function retryReturn(transferId: number, reason: string): Promise<void> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/issues.ts').then(({ mockRetryReturn }) => mockCall(() => mockRetryReturn(transferId, reason), 700))
    : await request<ReturnRetryResponse>(`/admin/transfers/${transferId}/return-retry`, { method: 'POST', body: { reason }, okStatus: 202 });
  if (result?.status !== 'ACCEPTED') throw apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', 200);
}
