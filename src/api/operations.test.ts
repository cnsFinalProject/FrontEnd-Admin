import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { startSession } from '../lib/session.ts';
import { fakeFetch, json, memoryStorage, tokens, type Call } from '../testing/fakes.ts';
import { getDashboard } from './dashboard.ts';
import { getIssues, retryReturn } from './issues.ts';
import { mockDashboard } from './mock/fixtures/dashboard.ts';
import { mockIssueList } from './mock/fixtures/issues.ts';
import { mockServicesHealth } from './mock/fixtures/services.ts';
import { getServicesHealth } from './services.ts';

let restore = () => {};

function answer(handler: (call: Call) => Response) {
  const fake = fakeFetch(handler);
  restore = fake.restore;
  return fake.calls;
}

beforeEach(() => {
  memoryStorage();
  startSession(tokens(1), { name: '박조회', role: 'VIEWER' });
});
afterEach(() => restore());

test('API-ADM-02, 08 을 명세의 주소로 부른다', async () => {
  const calls = answer((call) => json(200, call.url.includes('dashboard') ? mockDashboard('') : mockServicesHealth('')));
  assert.equal((await getDashboard()).members, 312);
  assert.equal((await getServicesHealth()).services.length, 8);
  assert.deepEqual(calls.map((c) => `${c.method} ${c.url}`), ['GET /api/v1/admin/dashboard', 'GET /api/v1/admin/services/health']);
});

test('200 이어도 약속한 모양이 아니면 0건이 아니라 실패다', async () => {
  answer(() => json(200, {}));
  await assert.rejects(getDashboard(), { code: 'BAD_RESPONSE' });
  await assert.rejects(getServicesHealth(), { code: 'BAD_RESPONSE' });
});

test('권한 없음은 그대로 던지고 다시 부르지 않는다', async () => {
  const calls = answer(() => json(403, { code: 'FORBIDDEN', message: '권한이 없어요.' }));
  await assert.rejects(getDashboard(), { code: 'FORBIDDEN', status: 403 });
  assert.equal(calls.length, 1);
});

test('API-ADM-06 은 종류를 고르지 않고 모두 받는다', async () => {
  const calls = answer(() => json(200, mockIssueList('')));
  assert.equal((await getIssues()).total, 5);
  assert.equal(calls[0].url, '/api/v1/admin/issues');
});

test('API-ADM-13: 이유만 보내고 202 ACCEPTED 일 때만 접수로 본다', async () => {
  const calls = answer(() => json(202, { status: 'ACCEPTED' }));
  await retryReturn(5201, '계좌 정지를 풀었다고 알려 옴');
  assert.equal(`${calls[0].method} ${calls[0].url}`, 'POST /api/v1/admin/transfers/5201/return-retry');
  assert.deepEqual(calls[0].body, { reason: '계좌 정지를 풀었다고 알려 옴' });
  restore();
  for (const body of [{}, { status: 'OK' }, null]) {
    answer(() => json(202, body));
    await assert.rejects(retryReturn(5201, '이유'), { code: 'BAD_RESPONSE' });
    restore();
  }
});

test('재반환은 실패해도 저절로 다시 보내지 않고, 결과 값을 넘긴다', async () => {
  const calls = answer(() => json(503, { code: 'UPSTREAM_UNAVAILABLE', message: '', details: { result: 'UNKNOWN' } }));
  await assert.rejects(retryReturn(5201, '이유'), { status: 503, details: { result: 'UNKNOWN' } });
  assert.equal(calls.length, 1);
});

test('API-ADM-13: 202 가 아닌 성공 응답은 ACCEPTED 라고 적혀 있어도 접수로 보지 않는다', async () => {
  for (const status of [200, 201]) {
    const calls = answer(() => json(status, { status: 'ACCEPTED' }));
    await assert.rejects(retryReturn(5201, '이유'), { code: 'BAD_RESPONSE', status });
    assert.equal(calls.length, 1);
    restore();
  }
});
