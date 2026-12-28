import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { startSession } from '../lib/session.ts';
import { fakeFetch, json, memoryStorage, tokens, type Call } from '../testing/fakes.ts';
import { getDashboard } from './dashboard.ts';
import { mockDashboard } from './mock/fixtures/dashboard.ts';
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
