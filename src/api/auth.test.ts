import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { fakeFetch, gate, json, memoryStorage, tokens } from '../testing/fakes.ts';
import { endSession, getSession, peekEndReason, SESSION_KEY, startSession, subscribeSession, takeEndReason } from '../lib/session.ts';
import { login, logout } from './auth.ts';
import { request, setApiBaseUrl } from './client.ts';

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

test('로그아웃을 누르면 서버 답을 기다리지 않고 바로 로그아웃으로 끝내고, 뒤에서 받은 새 토큰은 저장하지 않는다', async () => {
  const slow = gate();
  const f = fakeFetch(async (call) => {
    await slow.opened;
    if (call.url.endsWith('/token/refresh')) return json(200, { tokens: tokens(2) });
    return call.headers.Authorization === 'Bearer access-1' ? json(401, { code: 'TOKEN_EXPIRED', message: '' }) : new Response(null, { status: 204 });
  });
  restore = f.restore;
  startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
  const done = logout();
  assert.equal(getSession(), null);
  assert.equal(storage.map.size, 0);
  assert.equal(peekEndReason(), 'logout');
  slow.release();
  await done;
  assert.equal(f.calls.length, 3);
  assert.equal(storage.map.size, 0);
  assert.ok(f.calls.every((c) => c.keepalive), '탭을 닫아도 보낸 요청은 나가야 한다');
});

test('접근 토큰이 만료되고 서버의 로그인도 끝난 뒤 로그아웃해도 만료(01c)가 아니라 로그아웃으로 끝낸다', async () => {
  const reasons: (string | null)[] = [];
  const f = fakeFetch((call) => json(401, { code: call.url.endsWith('/token/refresh') ? 'REFRESH_TOKEN_INVALID' : 'TOKEN_EXPIRED', message: '' }));
  restore = f.restore;
  startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
  const off = subscribeSession(() => reasons.push(peekEndReason()));
  await logout();
  off();
  assert.deepEqual(reasons, ['logout']);
  assert.equal(f.calls.length, 2, '재발급은 한 번만');
});

test('A 의 로그아웃을 기다리는 사이 로그인한 B 는 그대로다(재발급이 되든 401 이든)', async () => {
  for (const refreshed of [() => json(200, { tokens: tokens(2) }), () => json(401, { code: 'REFRESH_TOKEN_INVALID', message: '' })]) {
    const slow = gate();
    const f = fakeFetch(async (call) => {
      if (call.url.endsWith('/admin/auth/login')) return json(200, { tokens: tokens(5), operator: { name: '박조회', role: 'VIEWER' } });
      await slow.opened;
      if (call.url.endsWith('/token/refresh')) return refreshed();
      return call.headers.Authorization === 'Bearer access-1' ? json(401, { code: 'TOKEN_EXPIRED', message: '' }) : new Response(null, { status: 204 });
    });
    startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
    const leaving = logout();
    await login('viewer01', 'pw');
    slow.release();
    await leaving;
    f.restore();
    assert.equal(getSession()?.accessToken, 'access-5');
    assert.equal(getSession()?.operator.name, '박조회');
    assert.ok(f.calls.every((c) => c.headers.Authorization !== 'Bearer access-5'), 'B 의 토큰으로 로그아웃을 보내지 않는다');
    endSession('logout');
  }
});

test('재발급을 기다리는 중에 로그아웃하면 refresh 를 또 쓰지 않고, 그 답의 새 토큰으로 서버의 로그인을 끝낸다', async () => {
  const slow = gate();
  const f = fakeFetch(async (call) => {
    if (call.url.endsWith('/token/refresh')) {
      await slow.opened;
      return json(200, { tokens: tokens(2) });
    }
    return call.headers.Authorization === 'Bearer access-1' ? json(401, { code: 'TOKEN_EXPIRED', message: '' }) : new Response(null, { status: 204 });
  });
  restore = f.restore;
  startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
  const old = assert.rejects(request('/admin/dashboard'), { code: 'SESSION_ENDED' });
  while (f.calls.length < 2) await new Promise((r) => setTimeout(r, 1));
  const leaving = logout();
  assert.equal(getSession(), null);
  slow.release();
  await Promise.all([leaving, old]);
  assert.deepEqual(f.calls.map((c) => c.url.split('/admin/')[1]), ['dashboard', 'auth/token/refresh', 'auth/logout', 'auth/logout']);
  assert.equal(f.calls[3].headers.Authorization, 'Bearer access-2');
  assert.equal(storage.map.size, 0);
});

test('로그아웃하는 사이 재발급이 끝나도 옛 로그인이 되살아나지 않는다', async () => {
  const refreshGate = gate();
  const f = fakeFetch(async (call) => {
    if (call.url.endsWith('/admin/auth/logout')) return new Response(null, { status: 204 });
    if (!call.url.endsWith('/token/refresh')) return json(401, { code: 'UNAUTHENTICATED', message: '' });
    await refreshGate.opened;
    return json(200, { tokens: tokens(2) });
  });
  restore = f.restore;
  startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
  const old = request('/admin/dashboard');
  while (f.calls.length < 2) await new Promise((r) => setTimeout(r, 1));
  await logout();
  refreshGate.release();
  await assert.rejects(old, { code: 'SESSION_ENDED' });
  assert.equal(getSession(), null);
  assert.equal(storage.map.size, 0);
});

test('접근 토큰만 만료된 뒤(TOKEN_EXPIRED) 로그아웃하면 재발급하고 새 토큰으로 한 번 더 보내 서버의 로그인도 끝낸다', async () => {
  const f = fakeFetch((call) => {
    if (call.url.endsWith('/token/refresh')) return json(200, { tokens: tokens(2) });
    if (call.headers.Authorization === 'Bearer access-1') return json(401, { code: 'TOKEN_EXPIRED', message: '' });
    return new Response(null, { status: 204 });
  });
  restore = f.restore;
  startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
  await logout();
  assert.deepEqual(f.calls.map((c) => c.url.split('/admin/auth/')[1]), ['logout', 'token/refresh', 'logout']);
  assert.equal(f.calls[2].headers.Authorization, 'Bearer access-2');
  assert.equal(getSession(), null);
  assert.equal(takeEndReason(), 'logout');
});

test('만료된 뒤 로그아웃에서 재발급이 막혀도(429) 이 브라우저의 토큰은 지운다', async () => {
  const f = fakeFetch((call) => (call.url.endsWith('/token/refresh') ? json(429, { code: 'RATE_LIMITED', message: '' }) : json(401, { code: 'TOKEN_EXPIRED', message: '' })));
  restore = f.restore;
  startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
  await logout();
  assert.equal(f.calls.length, 2);
  assert.equal(getSession(), null);
  assert.equal(takeEndReason(), 'logout');
});

test('로그인 200 이어도 토큰이 빠졌거나 모르는 역할이면 저장하지 않고 BAD_RESPONSE 로 끝낸다', async () => {
  const good = { tokens: tokens(1), operator: { name: '김운영', role: 'ADMIN' } };
  for (const body of [undefined, {}, { ...good, tokens: { accessToken: 'a' } }, { ...good, operator: { name: '김운영', role: 'OWNER' } }, { tokens: good.tokens }]) {
    const f = fakeFetch(() => json(200, body));
    await assert.rejects(login('admin01', 'pw'), { code: 'BAD_RESPONSE' });
    f.restore();
    assert.equal(getSession(), null);
    assert.equal(storage.map.size, 0);
  }
});
