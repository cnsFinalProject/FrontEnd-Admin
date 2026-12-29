import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { startSession } from '../lib/session.ts';
import { fakeFetch, json, memoryStorage, tokens, type Call } from '../testing/fakes.ts';
import type { ContractFilter } from '../types/lookups.ts';
import { getContract, listContracts } from './contracts.ts';

const item = {
  contractId: 7, contractNo: 'L-20261019-0007', status: 'REPAYING', version: 1, amount: 300_000,
  createdAt: '2026-10-19T01:02:00Z', concludedAt: '2026-10-19T01:48:00Z', endedAt: null,
};
const contract = {
  ...item, connectMethod: 'QR', lender: { nameMasked: '이*린' }, borrower: { nameMasked: '박*윤' },
  disbursingAt: null, openCancelRequest: false, openChangeRequest: false,
};
const installment = { label: '1', dueDate: '2026-11-19', amount: 300_000, paidAt: null, status: 'SCHEDULED', requestNo: null };
const repayment = { principal: 300_000, paid: 0, remaining: 300_000, disbursedAt: '2026-10-19T02:05:00Z', disburseRequestNo: 'T-1', installments: [installment] };
const detail = { contract, repayment, logId: 10482, unavailable: [] };
const list = { items: [item], totalCount: 1, nextCursor: null };
let restore = () => {};

function answer(handler: (call: Call) => Response) {
  restore();
  const fake = fakeFetch(handler);
  restore = fake.restore;
  return fake.calls;
}

const first = (filter: ContractFilter = {}) => listContracts({ filter, cursor: null, shown: [] });
const bad = { code: 'BAD_RESPONSE' };
/** 필드를 하나씩 뺀 것들 */
const without = (value: object) => Object.keys(value).map((key) => Object.fromEntries(Object.entries(value).filter(([name]) => name !== key)));

beforeEach(() => {
  memoryStorage();
  startSession(tokens(1), { name: '박조회', role: 'VIEWER' });
});
afterEach(() => restore());

test('API-ADM-04: 고른 조건만 보내고 한 번에 20건을 받는다', async () => {
  const calls = answer(({ url }) => json(200, url.includes('contractNo') ? { ...list, items: [], totalCount: 0 } : list));
  assert.deepEqual(await first({ status: 'REPAYING', from: '2026-10-01', to: '2026-10-31' }), list);
  await first({ contractNo: 'L-1&2' });
  await first();
  assert.deepEqual(calls.map((call) => call.url.replace('/api/v1/admin/contracts', '')), [
    '?status=REPAYING&from=2026-10-01&to=2026-10-31&size=20', '?contractNo=L-1%262&size=20', '?size=20',
  ]);
});

test('더 보기: cursor 를 보내고 앞줄 뒤에 이으며, 다시 온 같은 계약은 한 번만 보인다', async () => {
  const calls = answer(() => json(200, { items: [item, { ...item, contractId: 8 }], totalCount: 2, nextCursor: null }));
  const shown = (await first()).items.slice(0, 1);
  const next = await listContracts({ filter: { status: 'REPAYING' }, cursor: 'a b', shown });
  assert.deepEqual(next.items.map((row) => row.contractId), [7, 8]);
  assert.match(calls[1].url, /status=REPAYING&cursor=a%20b&size=20$/);
});

test('API-ADM-12: 회차까지 받고, 송금 서비스가 답하지 않으면 null 그대로 돌려준다', async () => {
  const calls = answer(() => json(200, detail));
  assert.deepEqual(await getContract(7), detail);
  assert.equal(calls[0].url, '/api/v1/admin/contracts/7');
  const partial = { ...detail, repayment: null, unavailable: ['trade'] };
  answer(() => json(200, partial));
  assert.deepEqual(await getContract(7), partial);
});

test('아직 없는 값, 없는 상대, 못 받은 이름은 실패가 아니다', async () => {
  const early = { ...contract, contractNo: null, amount: null, version: 0, concludedAt: null, connectMethod: null, lender: { nameMasked: null }, borrower: null, status: 'NEW_ONE' };
  const empty = { principal: null, paid: null, remaining: null, disbursedAt: null, disburseRequestNo: null, installments: [] };
  answer(() => json(200, { ...detail, contract: early, repayment: empty }));
  assert.deepEqual((await getContract(7)).contract, early);
});

test('0건, 무응답, 기록 저장 실패를 섞지 않는다', async () => {
  answer(() => json(200, { items: [], totalCount: 0, nextCursor: null }));
  assert.equal((await first()).totalCount, 0);
  for (const code of ['UPSTREAM_UNAVAILABLE', 'AUDIT_LOG_FAILED']) {
    answer(() => json(503, { code, message: '실패', traceId: 'trace-1' }));
    await assert.rejects(first(), { code, status: 503, traceId: 'trace-1' });
    await assert.rejects(getContract(7), { code });
  }
});

test('목록: 필드가 하나라도 빠지거나 모양이 다르면 0건이나 「—」가 아니라 실패로 던진다', async () => {
  const rows = [...without(item), ...[{ contractId: '7' }, { status: '' }, { version: null }, { amount: -1 }, { createdAt: null }, { endedAt: '곧' }].map((over) => ({ ...item, ...over }))];
  for (const body of [null, '<html></html>', ...without(list), { ...list, items: null }, ...rows.map((row) => ({ ...list, items: [row] }))]) {
    answer(() => json(200, body));
    await assert.rejects(first(), bad, JSON.stringify(body));
  }
});

test('시각: 달력에 없는 날, 시간대 없는 값, 시각이 아닌 글은 목록과 상세의 모든 시각에서 실패로 던진다', async () => {
  for (const at of ['2026-02-30T10:00:00Z', '2026-10-19T01:02:00', '1', '2026-10-19T10:02:00+09:00']) {
    for (const field of ['createdAt', 'concludedAt', 'endedAt']) {
      answer(() => json(200, { ...list, items: [{ ...item, [field]: at }] }));
      await assert.rejects(first(), bad, `목록 ${field} ${at}`);
    }
    const bodies = [
      ...['createdAt', 'concludedAt', 'endedAt', 'disbursingAt'].map((field) => ({ ...detail, contract: { ...contract, [field]: at } })),
      { ...detail, repayment: { ...repayment, disbursedAt: at } },
      { ...detail, repayment: { ...repayment, installments: [{ ...installment, paidAt: at }] } },
    ];
    for (const body of bodies) {
      answer(() => json(200, body));
      await assert.rejects(getContract(7), bad, JSON.stringify(body));
    }
  }
});

test('문서번호로 찾으면 그 계약만 받는다. 차례가 붙은 번호로 찾으면 처음 번호가 온다', async () => {
  const find = (contractNo: string, answered: string | null) => {
    answer(() => json(200, { ...list, items: [{ ...item, contractNo: answered }] }));
    return first({ contractNo });
  };
  for (const wanted of ['L-20261008-0009', 'L-20261008-0009-2', 'L-20261008-0009-12', 'l-20261008-0009-2']) {
    assert.equal((await find(wanted, 'L-20261008-0009')).items.length, 1, wanted);
  }
  for (const [wanted, answered] of [
    ['L-20261019-0007', 'L-OTHER'], ['L-20261019-0007', null], ['L-20261019-0007', 'L-20261019'], ['L-20261019-0007', 'L-20261019-00071'], ['L-20261008-0009-2', 'L-20261008-0010'],
  ] as const) {
    await assert.rejects(find(wanted, answered), bad, `${wanted} ${answered}`);
  }
  // 조건으로 찾을 때는 번호가 아직 없는 계약도 온다
  answer(() => json(200, { ...list, items: [{ ...item, contractNo: null }] }));
  assert.equal((await first({ status: 'NEGOTIATING' })).items.length, 1);
});

test('상세: 다른 계약이거나 필드가 하나라도 빠지면 실패로 던진다', async () => {
  const contracts = [...without(contract), ...[{ contractId: 8 }, { lender: {} }, { borrower: {} }, { openCancelRequest: null }, { openChangeRequest: 'false' }].map((over) => ({ ...contract, ...over }))];
  const repayments = [...without(repayment), { ...repayment, disbursedAt: '' }, { ...repayment, installments: null }];
  const installments = [...without(installment), ...[{ label: 1 }, { dueDate: '2026-02-30' }, { amount: null }, { status: null }].map((over) => ({ ...installment, ...over }))];
  const bodies: unknown[] = [
    null,
    ...without(detail),
    ...contracts.map((value) => ({ ...detail, contract: value })),
    ...repayments.map((value) => ({ ...detail, repayment: value })),
    ...installments.map((value) => ({ ...detail, repayment: { ...repayment, installments: [value] } })),
  ];
  for (const body of bodies) {
    answer(() => json(200, body));
    await assert.rejects(getContract(7), bad, JSON.stringify(body));
  }
});

test('목록: 전체 건수가 받은 줄보다 적으면 0건이라고 하지 않고 실패로 던진다', async () => {
  answer(() => json(200, { items: [item], totalCount: 0, nextCursor: null }));
  await assert.rejects(first(), { code: 'BAD_RESPONSE' });
});
