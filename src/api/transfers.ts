// 거래 조회 · 주인: 진성민
// API-ADM-05 거래 조회(API 명세 초안 v0.6.67). F-ADM-05, F-ADM-07.
// 부를 때마다 서버에 조회 기록이 한 줄 남는다. 화면은 lib/auditedLookup.ts 로 부른다.
// 요청번호는 여기서 요청을 만들 때만 쓰고 브라우저 주소에 넣거나 콘솔에 적지 않는다.

import { isUtcTime } from '../lib/day.ts';
import type { AdminTransfer, AdminTransferResponse } from '../types/lookups.ts';
import { apiError, request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/** 명세의 필드가 모두 있어야 한다. 구분, 상태, 실패 이유는 글자인지만 보고 모르는 값은 받은 그대로 보인다(domain/transfer.ts) */
function isTransfer(value: unknown): value is AdminTransfer {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    [v.requestNo, v.kind, v.status].every(isText) &&
    Number.isSafeInteger(v.amount) &&
    (v.amount as number) >= 0 &&
    (v.failureCode === null || isText(v.failureCode)) &&
    isUtcTime(v.requestedAt) &&
    (v.completedAt === null || isUtcTime(v.completedAt))
  );
}

/** API-ADM-05. 없는 번호면 404 TRANSFER_NOT_FOUND. 찾은 번호와 다른 거래가 오면 보여 주지 않는다(대소문자는 가리지 않음. contracts.ts 의 isWanted 와 같다) */
export async function getTransfer(requestNo: string): Promise<AdminTransfer> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/transfers.ts').then(({ mockGetTransfer, mockTransferDelay }) =>
        mockCall(() => mockGetTransfer(requestNo), mockTransferDelay(requestNo)),
      )
    : await request<AdminTransferResponse>('/admin/transfers', { query: { requestNo } });
  const transfer: unknown = result?.transfer;
  if (!isTransfer(transfer) || transfer.requestNo.toUpperCase() !== requestNo.toUpperCase()) {
    throw apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', 200);
  }
  return transfer;
}
