import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { startSession } from '../lib/session.ts';
import { fakeFetch, json, memoryStorage, tokens, type Call } from '../testing/fakes.ts';
import { getTransfer } from './transfers.ts';

const transfer = {
  requestNo: 'T-20261219-0377', kind: 'REPAY', amount: 30_000, status: 'FAILED', failureCode: 'INSUFFICIENT_BALANCE',
  requestedAt: '2026-12-19T04:21:40Z', completedAt: '2026-12-19T04:21:41Z',
};
let restore = () => {};

function answer(handler: (call: Call) => Response) {
  restore();
  const fake = fakeFetch(handler);
  restore = fake.restore;
  return fake.calls;
}

beforeEach(() => {
  memoryStorage();
  startSession(tokens(1), { name: '박조회', role: 'VIEWER' });
});
afterEach(() => restore());

test('API-ADM-05: 요청번호를 query 로 보내고 거래 하나를 돌려준다', async () => {
  const calls = answer(() => json(200, { transfer }));
  assert.deepEqual(await getTransfer(transfer.requestNo), transfer);
  assert.equal(calls[0].url, '/api/v1/admin/transfers?requestNo=T-20261219-0377');
});

test('소문자로 찾아 온 거래도 같은 거래로 받는다. 서버가 대소문자를 가리지 않고 찾을 수 있다', async () => {
  const calls = answer(() => json(200, { transfer }));
  assert.deepEqual(await getTransfer('t-20261219-0377'), transfer);
  assert.equal(calls[0].url, '/api/v1/admin/transfers?requestNo=t-20261219-0377');
  await assert.rejects(getTransfer('t-20261219-0378'), { code: 'BAD_RESPONSE' });
});

test('끝나지 않은 거래의 null 과 모르는 상태는 실패가 아니다', async () => {
  const waiting = { ...transfer, status: 'NEW_ONE', failureCode: null, completedAt: null };
  answer(() => json(200, { transfer: waiting }));
  assert.deepEqual(await getTransfer(transfer.requestNo), waiting);
});

test('없는 번호, 무응답, 기록 저장 실패를 섞지 않는다', async () => {
  for (const [status, code] of [[404, 'TRANSFER_NOT_FOUND'], [503, 'UPSTREAM_UNAVAILABLE'], [503, 'AUDIT_LOG_FAILED']] as const) {
    answer(() => json(status, { code, message: '실패' }));
    await assert.rejects(getTransfer('T-1'), { code, status });
  }
});

test('시각: 달력에 없는 날, 시간대 없는 값, 시각이 아닌 글은 실패로 던진다', async () => {
  for (const at of ['2026-02-30T10:00:00Z', '2026-12-19T04:21:40', '1', '2026-12-19T13:21:40+09:00']) {
    for (const field of ['requestedAt', 'completedAt']) {
      answer(() => json(200, { transfer: { ...transfer, [field]: at } }));
      await assert.rejects(getTransfer(transfer.requestNo), { code: 'BAD_RESPONSE' }, `${field} ${at}`);
    }
  }
});

test('필드가 하나라도 빠지거나, 모양이 다르거나, 다른 거래가 오면 실패로 던진다', async () => {
  const missing = Object.keys(transfer).map((key) => Object.fromEntries(Object.entries(transfer).filter(([name]) => name !== key)));
  const wrong = [{ requestNo: 'T-9' }, { kind: '' }, { amount: '30000' }, { amount: -1 }, { status: null }, { failureCode: '' }, { requestedAt: null }, { completedAt: '곧' }].map((over) => ({ ...transfer, ...over }));
  for (const body of [null, {}, '<html></html>', { transfer: null }, ...[...missing, ...wrong].map((value) => ({ transfer: value }))]) {
    answer(() => json(200, body));
    await assert.rejects(getTransfer(transfer.requestNo), { code: 'BAD_RESPONSE' }, JSON.stringify(body));
  }
});
