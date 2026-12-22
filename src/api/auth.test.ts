import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { fakeFetch, json, memoryStorage, tokens } from '../testing/fakes.ts';
import { getSession, peekEndReason, SESSION_KEY, subscribeSession, takeEndReason } from '../lib/session.ts';
import { login, logout } from './auth.ts';
import { setApiBaseUrl } from './client.ts';

let storage: ReturnType<typeof memoryStorage>;
let restore: () => void = () => {};

beforeEach(() => {
  storage = memoryStorage();
  setApiBaseUrl('http://gateway.test');
  takeEndReason();
});
afterEach(() => restore());

test('로그인(API-ADM-01)은 토큰 없이 보내고, 토큰과 이름, 역할을 sessionStorage 에 둔다', async () => {
  const f = fakeFetch(() => json(200, { tokens: tokens(1), operator: { name: '김운영', role: 'VIEWER' } }));
  restore = f.restore;
  await login(' admin01 ', 'pw');
  assert.equal(f.calls[0].url, 'http://gateway.test/api/v1/admin/auth/login');
  assert.deepEqual(f.calls[0].body, { loginId: 'admin01', password: 'pw' });
  assert.equal(f.calls[0].headers.Authorization, undefined);
  const saved = JSON.parse(storage.map.get(SESSION_KEY)!);
  assert.equal(saved.accessToken, 'access-1');
  assert.deepEqual(saved.operator, { name: '김운영', role: 'VIEWER' });
});

test('로그아웃(API-ADM-10)이 성공하면 저장소를 비운다', async () => {
  const f = fakeFetch((call) => (call.url.endsWith('/admin/auth/login') ? json(200, { tokens: tokens(1), operator: { name: '김운영', role: 'ADMIN' } }) : new Response(null, { status: 204 })));
  restore = f.restore;
  await login('admin01', 'pw');
  await logout();
  assert.equal(f.calls[1].url, 'http://gateway.test/api/v1/admin/auth/logout');
  assert.equal(f.calls[1].headers.Authorization, 'Bearer access-1');
  assert.equal(getSession(), null);
  assert.equal(storage.map.size, 0);
  assert.equal(takeEndReason(), 'logout');
});

test('로그아웃 요청이 실패해도(서버 오류, 끊김) 이 브라우저의 토큰은 지운다', async () => {
  for (const respond of [() => json(500, { code: 'INTERNAL', message: '' }), () => { throw new TypeError('끊김'); }]) {
    const f = fakeFetch((call) => (call.url.endsWith('/admin/auth/login') ? json(200, { tokens: tokens(1), operator: { name: '김운영', role: 'ADMIN' } }) : respond()));
    await login('admin01', 'pw');
    await logout();
    f.restore();
    assert.equal(getSession(), null);
    assert.equal(storage.map.has(SESSION_KEY), false);
  }
});

test('로그아웃이 401 이어도 재발급하지 않고, 만료(01c)가 아니라 로그아웃으로 끝낸다', async () => {
  const reasons: (string | null)[] = [];
  const f = fakeFetch((call) => {
    if (call.url.endsWith('/admin/auth/login')) return json(200, { tokens: tokens(1), operator: { name: '김운영', role: 'ADMIN' } });
    if (call.url.endsWith('/token/refresh')) return json(401, { code: 'REFRESH_TOKEN_INVALID', message: '' });
    return json(401, { code: 'UNAUTHENTICATED', message: '' });
  });
  restore = f.restore;
  await login('admin01', 'pw');
  const off = subscribeSession(() => reasons.push(peekEndReason()));
  await logout();
  off();
  assert.equal(f.calls.filter((c) => c.url.endsWith('/token/refresh')).length, 0, '로그아웃 한 번 때문에 refresh 를 바꾸지 않는다');
  assert.deepEqual(reasons, ['logout'], '중간에 expired 알림이 없어야 로그인 화면이 01c 로 열리지 않는다');
  assert.equal(getSession(), null);
  assert.equal(takeEndReason(), 'logout');
});
