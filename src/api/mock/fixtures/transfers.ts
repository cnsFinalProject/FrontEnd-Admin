// 거래 조회 목업 데이터 · 주인: 진성민
// 모두 지어낸 거래다. T-20261219-0412 와 T-20261219-0377 은 피그마 06b, 06c 의 예시 값이고,
// 나머지는 계약 목업의 요청번호에서 만들어 계약 상세에서 눌러도 금액이 맞는다.

import { endSession } from '../../../lib/session.ts';
import type { AdminTransfer, AdminTransferResponse, TransferStatus } from '../../../types/lookups.ts';
import { MOCK_DELAY_MS, mockFail } from '../index.ts';
import { mockContracts } from './contracts.ts';

const second = (iso: string, plus: number) => new Date(Date.parse(iso) + plus * 1000).toISOString();

function transfer(requestNo: string, kind: AdminTransfer['kind'], amount: number, status: TransferStatus, requestedAt: string, over: Partial<AdminTransfer> = {}): AdminTransfer {
  return { requestNo, kind, amount, status, failureCode: null, requestedAt, completedAt: status === 'COMPLETED' || status === 'FAILED' ? second(requestedAt, 1) : null, ...over };
}

const failed = (requestNo: string, kind: AdminTransfer['kind'], amount: number, requestedAt: string, failureCode: string | null) =>
  transfer(requestNo, kind, amount, 'FAILED', requestedAt, { failureCode });

/** 정해 둔 거래. 확인 중은 「47분째」가 보이게 지금보다 47분 앞으로 둔다 */
function fixed(): AdminTransfer[] {
  return [
    transfer('T-20261219-0412', 'DISBURSE', 300_000, 'CONFIRMING', second(new Date().toISOString(), -47 * 60 - 10)),
    transfer('T-20261219-0201', 'DISBURSE', 120_000, 'REQUESTED', '2026-12-19T02:20:08Z'),
    failed('T-20261219-0377', 'REPAY', 30_000, '2026-12-19T04:21:40Z', 'INSUFFICIENT_BALANCE'),
    failed('T-20261219-0388', 'REPAY', 100_000, '2026-12-19T05:02:11Z', 'DAILY_LIMIT_EXCEEDED'),
    failed('T-20261220-0015', 'DISBURSE', 200_000, '2026-12-20T01:10:30Z', 'DEPOSIT_REJECTED_RETURNED'),
    failed('T-20261220-0016', 'DISBURSE', 80_000, '2026-12-20T01:12:02Z', 'ACCOUNT_CLOSED'),
    // 아직 모르는 실패 이유와 상태가 와도 받은 값 그대로 보이는지
    failed('T-20261220-0017', 'REPAY', 50_000, '2026-12-20T01:15:44Z', 'NEW_REASON'),
    transfer('T-20261220-0018', 'DISBURSE', 60_000, 'RETURN_HELD' as TransferStatus, '2026-12-20T01:20:19Z'),
  ];
}

/** 계약 목업에 있는 도착한 대여 송금과 갚은 회차 */
function fromContracts(): AdminTransfer[] {
  return mockContracts().flatMap(({ contract, repayment }) => {
    if (!repayment?.disburseRequestNo || !repayment.disbursedAt) return [];
    return [
      transfer(repayment.disburseRequestNo, 'DISBURSE', contract.amount ?? 0, 'COMPLETED', second(repayment.disbursedAt, -1)),
      ...repayment.installments.flatMap((item) => (item.requestNo && item.paidAt ? [transfer(item.requestNo, 'REPAY', item.amount, 'COMPLETED', second(item.paidAt, -1))] : [])),
    ];
  });
}

export function mockTransfers(): AdminTransfer[] {
  return [...fixed(), ...fromContracts()];
}

/** 요청번호 칸에 넣으면 실패 화면을 여는 말. 회원, 계약 화면과 같다 */
const FAILURES: Record<string, () => never> = {
  down01: () => mockFail('UPSTREAM_UNAVAILABLE', '송금 서비스가 답하지 않아요.', 503),
  audit01: () => mockFail('AUDIT_LOG_FAILED', '조회 기록을 남기지 못했어요.', 503),
  forbid01: () => mockFail('FORBIDDEN', '권한이 없어요.', 403),
  offline01: () => mockFail('NETWORK_ERROR', '서버에 연결하지 못했어요.', 0),
  expire01: () => {
    endSession('expired');
    return mockFail('SESSION_ENDED', '로그인 시간이 끝났어요. 다시 로그인해 주세요.', 401);
  },
};

/** slow01 은 3초 뒤에 답한다 */
export function mockTransferDelay(requestNo: string): number {
  return requestNo === 'slow01' ? 3000 : MOCK_DELAY_MS;
}

/** API-ADM-05 목업 */
export function mockGetTransfer(requestNo: string): AdminTransferResponse {
  if (Object.hasOwn(FAILURES, requestNo)) FAILURES[requestNo]();
  const wanted = requestNo === 'slow01' ? 'T-20261219-0412' : requestNo;
  const found = mockTransfers().find((item) => item.requestNo === wanted);
  if (!found) mockFail('TRANSFER_NOT_FOUND', '없는 거래예요.', 404);
  return { transfer: { ...found, requestNo } };
}
