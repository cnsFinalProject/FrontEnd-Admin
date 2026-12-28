// 계약 조회 목업 데이터 · 주인: 진성민
// 모두 지어낸 계약이다. 2026년 10월에 만든 상환 중 6건과 L-20261219-0033 은 피그마 05, 05b, 05c 의 예시 값이고 이름은 처음부터 가린 값만 둔다.

import { formatKstDay } from '../../../lib/day.ts';
import { endSession } from '../../../lib/session.ts';
import type {
  AdminContract, AdminContractDetailResponse, AdminContractListResponse, AdminInstallment, AdminRepayment, ContractFilter, ContractStatus,
} from '../../../types/lookups.ts';
import { MOCK_DELAY_MS, mockFail } from '../index.ts';

type MockContract = { contract: AdminContract; repayment: AdminRepayment | null };

/** 한국 시각 「2026-10-19 10:02」을 UTC 로 */
const kst = (text: string) => new Date(`${text.replace(' ', 'T')}:00+09:00`).toISOString();

function contract(contractId: number, contractNo: string | null, status: ContractStatus, createdAt: string, over: Partial<AdminContract> = {}): AdminContract {
  return {
    contractId, contractNo, status, version: 1, amount: 300_000, createdAt: kst(createdAt), concludedAt: null, endedAt: null,
    connectMethod: 'QR', lender: { nameMasked: '이*린' }, borrower: { nameMasked: '박*윤' }, disbursingAt: null,
    openCancelRequest: false, openChangeRequest: false, ...over,
  };
}

/** 아직 도착한 돈이 없을 때 */
const notSent = (principal: number | null, disburseRequestNo: string | null = null): AdminRepayment => ({
  principal, paid: null, remaining: null, disbursedAt: null, disburseRequestNo, installments: [],
});

type Row = [label: string, dueDate: string, amount: number, paidAt: string | null, status: AdminInstallment['status'], requestNo: string | null];

function sent(disbursedAt: string, disburseRequestNo: string, rows: Row[]): AdminRepayment {
  const installments = rows.map(([label, dueDate, amount, paidAt, status, requestNo]) => ({
    label, dueDate, amount, paidAt: paidAt && kst(paidAt), status, requestNo,
  }));
  const sum = (items: AdminInstallment[]) => items.reduce((total, item) => total + item.amount, 0);
  const paid = sum(installments.filter((item) => item.status === 'PAID'));
  return { principal: sum(installments), paid, remaining: sum(installments) - paid, disbursedAt: kst(disbursedAt), disburseRequestNo, installments };
}

const pad = (value: number, length: number) => String(value).padStart(length, '0');

/** 쪽을 넘겨 볼 수 있게 채우는 줄. 완납은 9월, 취소됨은 8월에 하루 한 건씩 */
function filler(status: 'COMPLETED' | 'CANCELLED', count: number): MockContract[] {
  return Array.from({ length: count }, (_, i) => {
    const month = status === 'COMPLETED' ? '09' : '08';
    const day = pad(i + 1, 2);
    const at = (time: string) => `2026-${month}-${day} ${time}`;
    const no = `2026${month}${day}`;
    const amount = (i % 5 + 1) * 50_000;
    return {
      contract: contract((status === 'COMPLETED' ? 4100 : 4000) + i, `L-${no}-${pad(i + 11, 4)}`, status, at('10:10'), {
        amount, concludedAt: kst(at('11:20')), endedAt: kst(status === 'COMPLETED' ? `2026-10-${day} 09:30` : at('15:40')),
        lender: { nameMasked: '윤*호' }, borrower: { nameMasked: '서*은' },
      }),
      repayment:
        status === 'COMPLETED'
          ? sent(at('11:40'), `T-${no}-${pad(i + 101, 4)}`, [['1', `2026-10-${day}`, amount, `2026-10-${day} 09:30`, 'PAID', `T-202610${day}-${pad(i + 61, 4)}`]])
          : notSent(amount),
    };
  });
}

const CONTRACTS: MockContract[] = [
  // 피그마 05 의 여섯 건
  {
    contract: contract(5031, 'L-20261028-0031', 'REPAYING', '2026-10-28 19:02', { amount: 150_000, concludedAt: kst('2026-10-28 20:15'), connectMethod: 'INVITE', lender: { nameMasked: '한*우' }, borrower: { nameMasked: '오*진' } }),
    repayment: sent('2026-10-28 20:31', 'T-20261028-0140', [['1', '2027-01-28', 150_000, null, 'SCHEDULED', null]]),
  },
  {
    contract: contract(5012, 'L-20261024-0012', 'REPAYING', '2026-10-24 11:40', { amount: 123_456, concludedAt: kst('2026-10-24 13:08'), lender: { nameMasked: '정*나' }, borrower: { nameMasked: '강*수' } }),
    repayment: sent('2026-10-24 13:20', 'T-20261024-0088', [
      ['1', '2026-11-24', 61_728, '2026-11-24 08:12', 'PAID', 'T-20261124-0021'],
      ['2', '2027-01-24', 61_728, null, 'SCHEDULED', null],
    ]),
  },
  {
    contract: contract(5007, 'L-20261019-0007', 'REPAYING', '2026-10-19 10:02', { concludedAt: kst('2026-10-19 10:48'), disbursingAt: kst('2026-10-19 11:04') }),
    repayment: sent('2026-10-19 11:05', 'T-20261019-0113', [
      ['1', '2026-11-19', 100_000, '2026-11-19 12:30', 'PAID', 'T-20261119-0094'],
      ['2', '2026-12-19', 100_000, null, 'SCHEDULED', 'T-20261219-0388'],
      ['3', '2027-01-19', 100_000, null, 'SCHEDULED', null],
    ]),
  },
  {
    contract: contract(5026, 'L-20261015-0026', 'REPAYING', '2026-10-15 21:10', { amount: 200_000, concludedAt: kst('2026-10-16 08:33'), openChangeRequest: true, lender: { nameMasked: '최*서' }, borrower: { nameMasked: '윤*아' } }),
    repayment: sent('2026-10-16 08:50', 'T-20261016-0009', [
      ['1', '2027-01-15', 100_000, null, 'SCHEDULED', null],
      ['2', '2027-02-15', 100_000, null, 'SCHEDULED', null],
    ]),
  },
  // 바뀐 계약. 문서번호는 처음 번호로 오고 -2 로도 찾을 수 있다. 2회차를 둘로 나눔
  {
    contract: contract(5009, 'L-20261008-0009', 'REPAYING', '2026-10-08 14:22', { version: 2, amount: 400_000, concludedAt: kst('2026-10-30 12:20'), lender: { nameMasked: '강*미' }, borrower: { nameMasked: '정*호' } }),
    repayment: sent('2026-10-08 15:40', 'T-20261008-0052', [
      ['1', '2026-10-28', 200_000, '2026-10-28 18:05', 'PAID', 'T-20261028-0077'],
      ['2-1', '2026-12-08', 100_000, '2026-12-08 09:14', 'PAID', 'T-20261208-0016'],
      ['2-2', '2027-01-08', 100_000, null, 'SCHEDULED', null],
    ]),
  },
  {
    contract: contract(5004, 'L-20261002-0004', 'REPAYING', '2026-10-02 09:31', { amount: 90_000, concludedAt: kst('2026-10-02 12:57'), lender: { nameMasked: '서*은' }, borrower: { nameMasked: '한*솔' } }),
    repayment: sent('2026-10-02 13:10', 'T-20261002-0031', [
      ['1', '2026-11-02', 30_000, '2026-11-02 21:44', 'PAID', 'T-20261102-0066'],
      ['2', '2026-12-02', 30_000, null, 'OVERDUE', 'T-20261219-0377'],
      ['3', '2027-01-02', 30_000, null, 'SCHEDULED', null],
    ]),
  },
  // 이상 건의 차용증 PDF 실패
  { contract: contract(3018, 'L-20261218-0018', 'CONCLUDED', '2026-12-18 09:20', { amount: 250_000, concludedAt: kst('2026-12-18 10:05') }), repayment: notSent(250_000) },
  // 피그마 05c
  {
    contract: contract(6033, 'L-20261219-0033', 'DISBURSING', '2026-12-19 09:41', { amount: 120_000, concludedAt: kst('2026-12-19 11:12'), disbursingAt: kst('2026-12-19 11:20'), connectMethod: 'INVITE', lender: { nameMasked: '정*나' }, borrower: { nameMasked: '최*재' } }),
    repayment: notSent(120_000, 'T-20261219-0201'),
  },
  {
    contract: contract(6041, 'L-20261220-0041', 'CONCLUDED', '2026-12-20 13:05', { amount: 500_000, concludedAt: kst('2026-12-20 14:30'), openCancelRequest: true }),
    repayment: notSent(500_000),
  },
  { contract: contract(6044, 'L-20261221-0044', 'SIGNING', '2026-12-21 10:15', { version: 0, amount: 70_000 }), repayment: notSent(null) },
  { contract: contract(6047, null, 'NEGOTIATING', '2026-12-21 16:20', { version: 0, amount: null, connectMethod: 'INVITE' }), repayment: notSent(null) },
  { contract: contract(6048, null, 'WAITING_PEER', '2026-12-22 08:55', { version: 0, amount: null, borrower: null }), repayment: notSent(null) },
  { contract: contract(6049, null, 'PEER_JOINED', '2026-12-22 09:10', { version: 0, amount: null }), repayment: notSent(null) },
  { contract: contract(6050, null, 'PEER_CONFIRMED', '2026-12-22 09:12', { version: 0, amount: null }), repayment: notSent(null) },
  { contract: contract(6052, 'L-20261216-0052', 'ENDED', '2026-12-16 18:30', { version: 0, amount: 250_000, endedAt: kst('2026-12-17 18:31') }), repayment: notSent(null) },
  // 상세에서 실패하거나 일부만 오는 계약
  { contract: contract(6071, 'L-20261217-0071', 'REPAYING', '2026-12-17 09:00', { concludedAt: kst('2026-12-17 09:40') }), repayment: null },
  {
    contract: contract(6072, 'L-20261217-0072', 'REPAYING', '2026-12-17 09:10', { concludedAt: kst('2026-12-17 09:50'), lender: { nameMasked: null }, borrower: { nameMasked: null } }),
    repayment: sent('2026-12-17 10:00', 'T-20261217-0012', [['1', '2027-01-17', 300_000, null, 'SCHEDULED', null]]),
  },
  { contract: contract(6073, 'L-20261217-0073', 'REPAYING', '2026-12-17 09:20', { concludedAt: kst('2026-12-17 09:55') }), repayment: null },
  { contract: contract(6074, 'L-20261217-0074', 'REPAYING', '2026-12-17 09:30', { concludedAt: kst('2026-12-17 10:05') }), repayment: null },
  { contract: contract(6075, 'L-20261217-0075', 'REPAYING', '2026-12-17 09:40', { concludedAt: kst('2026-12-17 10:15') }), repayment: null },
  // 보내는 중인데 송금 서비스가 답하지 않음, 송금은 도착했는데 회차가 비어 있음
  { contract: contract(6076, 'L-20261217-0076', 'DISBURSING', '2026-12-17 09:50', { concludedAt: kst('2026-12-17 10:20'), disbursingAt: kst('2026-12-17 10:25') }), repayment: null },
  {
    contract: contract(6077, 'L-20261217-0077', 'REPAYING', '2026-12-17 09:55', { concludedAt: kst('2026-12-17 10:30') }),
    repayment: { principal: 300_000, paid: 0, remaining: 300_000, disbursedAt: kst('2026-12-17 10:40'), disburseRequestNo: 'T-20261217-0031', installments: [] },
  },
  ...filler('COMPLETED', 23),
  ...filler('CANCELLED', 22),
];

export function mockContracts(): MockContract[] {
  return CONTRACTS;
}

/** 문서번호 칸에 넣으면 실패 화면을 여는 말. 회원 화면과 같다 */
const FAILURES: Record<string, () => never> = {
  down01: () => mockFail('UPSTREAM_UNAVAILABLE', '계약 서비스가 답하지 않아요.', 503),
  audit01: () => mockFail('AUDIT_LOG_FAILED', '조회 기록을 남기지 못했어요.', 503),
  forbid01: () => mockFail('FORBIDDEN', '권한이 없어요.', 403),
  offline01: () => mockFail('NETWORK_ERROR', '서버에 연결하지 못했어요.', 0),
  expire01: () => {
    endSession('expired');
    return mockFail('SESSION_ENDED', '로그인 시간이 끝났어요. 다시 로그인해 주세요.', 401);
  },
};

const DETAIL_FAILURES: Record<number, () => never> = {
  6073: () => mockFail('CONTRACT_NOT_FOUND', '없는 계약이에요.', 404),
  6074: FAILURES.down01,
  6075: FAILURES.audit01,
};

/** slow01 은 3초 뒤에 답한다 */
export function mockContractDelay(filter: ContractFilter): number {
  return filter.contractNo === 'slow01' ? 3000 : MOCK_DELAY_MS;
}

/** API-ADM-04 목업 */
export function mockListContracts(query: ContractFilter & { cursor?: string; size: number }): AdminContractListResponse {
  const { contractNo, status, from, to, cursor, size } = query;
  if (contractNo && Object.hasOwn(FAILURES, contractNo)) FAILURES[contractNo]();
  // 취소됨은 「더 보기」가 실패하는 모양을 보는 데 쓴다
  if (status === 'CANCELLED' && cursor) FAILURES.down01();
  const wanted = contractNo === 'slow01' ? 'L-20261019-0007' : contractNo;
  const dots = (day: string) => day.replaceAll('-', '.');
  const found = CONTRACTS.map((item) => item.contract)
    .filter((item) => {
      const numbers = [item.contractNo, ...Array.from({ length: Math.max(item.version - 1, 0) }, (_, i) => `${item.contractNo}-${i + 2}`)];
      const day = formatKstDay(item.createdAt);
      return (!wanted || numbers.includes(wanted)) && (!status || item.status === status) && (!from || day >= dots(from)) && (!to || day <= dots(to));
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const start = Number(cursor ?? 0);
  return {
    items: found.slice(start, start + size).map((item) => ({
      // slow01 은 찾은 번호를 그대로 돌려준다(거래 목업과 같음)
      contractId: item.contractId, contractNo: contractNo === 'slow01' ? contractNo : item.contractNo, status: item.status, version: item.version,
      amount: item.amount, createdAt: item.createdAt, concludedAt: item.concludedAt, endedAt: item.endedAt,
    })),
    totalCount: found.length,
    nextCursor: start + size < found.length ? String(start + size) : null,
  };
}

let nextLogId = 10482;

/** API-ADM-12 목업. 부를 때마다 기록번호가 하나씩 는다 */
export function mockGetContract(contractId: number): AdminContractDetailResponse {
  DETAIL_FAILURES[contractId]?.();
  const found = CONTRACTS.find((item) => item.contract.contractId === contractId);
  if (!found) mockFail('CONTRACT_NOT_FOUND', '없는 계약이에요.', 404);
  return { ...found, logId: nextLogId++, unavailable: found.repayment ? [] : ['trade'] };
}
