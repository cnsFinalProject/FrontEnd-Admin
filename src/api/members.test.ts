import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { startSession } from '../lib/session.ts';
import { fakeFetch, json, memoryStorage, tokens, type Call } from '../testing/fakes.ts';
import { getMember, searchMembers } from './members.ts';
import { mockMembers } from './mock/fixtures/members.ts';

const summary = {
  userId: 7, loginIdMasked: 'abc****', nameMasked: '박*윤', phoneMasked: '010-****-0000', status: 'ACTIVE',
  identityVerified: true, primaryAccountSet: true, createdAt: '2026-10-02T00:15:00Z',
};
const detail = { ...summary, pinLocked: false, signupStep: null, pendingExpiresAt: null };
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
  const calls = answer(() => json(200, { member: detail }));
  assert.deepEqual(await getMember(7), detail);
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

/** 한 필드만 바꾸거나 뺀 상세를 받아 본다 */
async function getWith(over: Record<string, unknown>) {
  answer(() => json(200, { member: { ...detail, ...over } }));
  try {
    return await getMember(7);
  } finally {
    restore();
  }
}

test('다른 회원의 상세가 오면 보여 주지 않는다', async () => {
  await assert.rejects(getWith({ userId: 8 }), { code: 'BAD_RESPONSE' });
});

test('빠지거나 타입이 다르면 화면의 뜻이 바뀌는 값은 실패로 던진다', async () => {
  // JSON 으로 보내므로 undefined 는 필드가 빠진 것과 같다
  for (const key of ['pinLocked', 'identityVerified', 'primaryAccountSet']) {
    for (const value of [undefined, null, 'false', 0]) {
      await assert.rejects(getWith({ [key]: value }), { code: 'BAD_RESPONSE' }, `${key} ${value}`);
    }
  }
  for (const over of [{ userId: '7' }, { status: undefined }, { status: '' }, { status: 1 }, { nameMasked: {} }, { signupStep: 1 }, { pendingExpiresAt: '곧' }]) {
    await assert.rejects(getWith(over), { code: 'BAD_RESPONSE' }, JSON.stringify(over));
  }
  for (const over of [{ userId: null }, { status: undefined }, { identityVerified: undefined }, { primaryAccountSet: 'true' }]) {
    answer(() => json(200, { items: [{ ...summary, ...over }] }));
    await assert.rejects(searchMembers('abc'), { code: 'BAD_RESPONSE' }, JSON.stringify(over));
    restore();
  }
});

test('명세의 필드가 하나라도 빠지면 검색과 상세 모두 실패로 던진다', async () => {
  const pending = { ...detail, status: 'PENDING', signupStep: 'ACCOUNT', pendingExpiresAt: '2026-12-31T00:00:00Z' };
  for (const full of [detail, pending]) {
    for (const key of Object.keys(full)) {
      await assert.rejects(getWith({ ...full, [key]: undefined }), { code: 'BAD_RESPONSE' }, `상세 ${full.status} ${key}`);
    }
  }
  for (const key of Object.keys(summary)) {
    answer(() => json(200, { items: [{ ...summary, [key]: undefined }] }));
    await assert.rejects(searchMembers('abc'), { code: 'BAD_RESPONSE' }, `검색 ${key}`);
    restore();
  }
});

test('목업 회원은 모두 응답 검사를 통과한다', async () => {
  for (const { member } of mockMembers()) {
    answer(() => json(200, { member, items: [member] }));
    assert.deepEqual(await getMember(member.userId), member);
    assert.deepEqual(await searchMembers(String(member.userId)), [member]);
    restore();
  }
});

test('비어 올 수 있는 값과 모르는 상태, 모르는 단계는 실패가 아니라 받은 그대로 돌려준다', async () => {
  const blank = { loginIdMasked: null, nameMasked: '', phoneMasked: null, createdAt: null };
  assert.deepEqual(await getWith({ ...blank, status: 'EXPIRED' }), { ...detail, ...blank, status: 'EXPIRED' });
  assert.equal((await getWith({ status: 'NEW_ONE' })).status, 'NEW_ONE');
  const pending = { status: 'PENDING', signupStep: 'WHAT', pendingExpiresAt: '2026-12-31T00:00:00Z' };
  assert.deepEqual(await getWith(pending), { ...detail, ...pending });
  assert.equal((await getWith({ status: 'PENDING' })).signupStep, null);
  answer(() => json(200, { items: [{ ...summary, ...blank, status: 'NEW_ONE' }] }));
  assert.equal((await searchMembers('abc'))[0].status, 'NEW_ONE');
});

test('pinLocked 의 null 은 이용 중이 아닐 때만 받고, 빠지거나 다른 타입이면 어느 상태든 실패로 던진다', async () => {
  for (const status of ['PENDING', 'SUSPENDED', 'WITHDRAWN', 'EXPIRED', 'NEW_ONE']) {
    assert.equal((await getWith({ status, pinLocked: null })).pinLocked, null);
    for (const pinLocked of [undefined, 'false', 0]) {
      await assert.rejects(getWith({ status, pinLocked }), { code: 'BAD_RESPONSE' }, `${status} ${pinLocked}`);
    }
  }
  await assert.rejects(getWith({ status: 'ACTIVE', pinLocked: null }), { code: 'BAD_RESPONSE' });
});

test('가입 기한이 빈 글이면 null 처럼 받고, 못 읽는 글이면 실패로 던진다', async () => {
  assert.equal((await getWith({ status: 'PENDING', pendingExpiresAt: '' })).pendingExpiresAt, '');
  await assert.rejects(getWith({ status: 'PENDING', pendingExpiresAt: '곧' }), { code: 'BAD_RESPONSE' });
});

test('가입 기한이 UTC 시각이 아니면 실패로 던지고, 가입 신청 시각만 틀리면 그 칸만 비운다', async () => {
  for (const at of ['2026-02-30T10:00:00Z', '2026-12-19T05:32:00', '2026-12-19T14:32:00+09:00', '곧']) {
    await assert.rejects(getWith({ status: 'PENDING', pendingExpiresAt: at }), { code: 'BAD_RESPONSE' }, at);
    assert.deepEqual(await getWith({ createdAt: at }), { ...detail, createdAt: '' }, at);
    answer(() => json(200, { items: [{ ...summary, createdAt: at }] }));
    assert.deepEqual(await searchMembers('abc'), [{ ...summary, createdAt: '' }], at);
    restore();
  }
  for (const at of [null, '', '2026-12-31T00:00:00.123456Z']) {
    const over = { status: 'PENDING', pendingExpiresAt: at, createdAt: at };
    assert.deepEqual(await getWith(over), { ...detail, ...over });
  }
});
