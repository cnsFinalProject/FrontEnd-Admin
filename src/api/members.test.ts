import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { startSession } from '../lib/session.ts';
import { fakeFetch, json, memoryStorage, tokens, type Call } from '../testing/fakes.ts';
import { getMember, searchMembers } from './members.ts';

const summary = { userId: 7, loginIdMasked: 'abc****', nameMasked: '박*윤', phoneMasked: '010-****-0000', status: 'ACTIVE' };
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

test('API-ADM-03: 앞뒤 빈칸을 지우고 q 하나만 보내며, 가린 값을 그대로 돌려준다', async () => {
  const calls = answer(() => json(200, { items: [summary] }));
  assert.deepEqual(await searchMembers('  Abc&12 '), [summary]);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].url, '/api/v1/admin/members?q=Abc%2612');
  assert.equal(calls[0].headers.Authorization, 'Bearer access-1');
  assert.equal(calls[0].cache, 'no-store');
});

test('API-ADM-11: 회원번호로 상세를 부른다', async () => {
  const calls = answer(() => json(200, { member: summary }));
  assert.deepEqual(await getMember(7), summary);
  assert.equal(calls[0].url, '/api/v1/admin/members/7');
});

test('0건과 회원 서비스 무응답, 기록 저장 실패를 섞지 않는다', async () => {
  answer(() => json(200, { items: [] }));
  assert.deepEqual(await searchMembers('none'), []);
  restore();
  for (const code of ['UPSTREAM_UNAVAILABLE', 'AUDIT_LOG_FAILED']) {
    answer(() => json(503, { code, message: '실패', traceId: 'trace-1' }));
    await assert.rejects(searchMembers('abc'), { code, status: 503, traceId: 'trace-1' });
    restore();
  }
});

test('200 이어도 약속한 모양이 아니면 0건이나 빈 상세가 아니라 실패로 던진다', async () => {
  for (const body of [{}, { items: null }, { items: [null] }, '<html></html>', null]) {
    answer(() => json(200, body));
    await assert.rejects(searchMembers('abc'), { code: 'BAD_RESPONSE' });
    restore();
  }
  for (const body of [{}, { member: null }, '<html></html>', null]) {
    answer(() => json(200, body));
    await assert.rejects(getMember(7), { code: 'BAD_RESPONSE' });
    restore();
  }
});
