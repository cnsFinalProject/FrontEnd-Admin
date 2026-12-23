import assert from 'node:assert/strict';
import { beforeEach, afterEach, test } from 'node:test';
import { fakeFetch, gate, json, memoryStorage, tokens, type Call } from '../testing/fakes.ts';
import { endSession, getSession, SESSION_KEY, startSession, takeEndReason } from '../lib/session.ts';
import { isApiError, REFRESH_PATH, request, setApiBaseUrl } from './client.ts';

const operator = { name: '김운영', role: 'ADMIN' as const };
let storage: ReturnType<typeof memoryStorage>;
let restore: () => void = () => {};

beforeEach(() => {
  storage = memoryStorage();
  setApiBaseUrl('http://gateway.test/');
  takeEndReason();
  startSession(tokens(1), operator);
});

afterEach(() => restore());

const isRefresh = (call: Call) => call.url.endsWith(REFRESH_PATH);
const bearer = (call: Call) => call.headers.Authorization;

test('경로 앞에 /api/v1 을 붙이고 Authorization 만 더 붙인다(gateway CORS 는 Authorization, Content-Type 만 허용)', async () => {
  const f = fakeFetch(() => json(200, { ok: true }));
  restore = f.restore;
  await request('/admin/dashboard', { query: { size: 20, cursor: undefined } });
  await request('/admin/transfers/7/return-retry', { method: 'POST', body: { reason: '확인' } });
  assert.equal(f.calls[0].url, 'http://gateway.test/api/v1/admin/dashboard?size=20');
  assert.deepEqual(Object.keys(f.calls[0].headers).sort(), ['Accept', 'Authorization']);
  assert.deepEqual(Object.keys(f.calls[1].headers).sort(), ['Accept', 'Authorization', 'Content-Type']);
  assert.equal(bearer(f.calls[0]), 'Bearer access-1');
});

test('실패 응답 Error 의 code, message, details, traceId 를 그대로 옮긴다', async () => {
  const f = fakeFetch(() =>
    json(503, { code: 'AUDIT_LOG_FAILED', message: '기록을 남기지 못했어요.', fieldErrors: [], details: { result: 'UNKNOWN' }, traceId: 'trace-1' }),
  );
  restore = f.restore;
  await assert.rejects(request('/admin/members', { query: { q: 'a' } }), (error: unknown) => {
    assert.ok(isApiError(error));
    assert.equal(error.code, 'AUDIT_LOG_FAILED');
    assert.equal(error.status, 503);
    assert.deepEqual(error.details, { result: 'UNKNOWN' });
    assert.equal(error.traceId, 'trace-1');
    return true;
  });
});

test('동시에 두 요청이 401 이면 재발급은 한 번만 하고, 두 요청 모두 새 토큰으로 다시 보낸다', async () => {
  const both401 = gate();
  let first = 0;
  const f = fakeFetch(async (call) => {
    if (isRefresh(call)) return json(200, { tokens: tokens(2) });
    if (bearer(call) === 'Bearer access-1') {
      first += 1;
      if (first === 2) both401.release();
      await both401.opened; // 두 요청이 모두 옛 토큰으로 나간 뒤 함께 401 을 받는다
      return json(401, { code: 'UNAUTHENTICATED', message: '로그인이 필요해요.' });
    }
    return json(200, { path: call.url });
  });
  restore = f.restore;

  const [a, b] = await Promise.all([request<{ path: string }>('/admin/dashboard'), request<{ path: string }>('/admin/issues')]);
  assert.match(a.path, /dashboard$/);
  assert.match(b.path, /issues$/);
  const refreshes = f.calls.filter(isRefresh);
  assert.equal(refreshes.length, 1);
  assert.deepEqual(refreshes[0].body, { refreshToken: 'refresh-1' });
  assert.equal(refreshes[0].headers.Authorization, undefined);
  assert.equal(getSession()?.accessToken, 'access-2');
  assert.equal(getSession()?.refreshToken, 'refresh-2', 'refresh 도 새것으로 바뀐다(확정 11)');
  assert.deepEqual(getSession()?.operator, operator, '이름과 역할은 그대로');
});

test('재발급이 끝난 뒤 도착한 옛 토큰의 401 은 다시 재발급하지 않고 새 토큰으로 보낸다', async () => {
  const late = gate();
  const f = fakeFetch(async (call) => {
    if (isRefresh(call)) return json(200, { tokens: tokens(2) });
    if (call.url.endsWith('/late') && bearer(call) === 'Bearer access-1') {
      await late.opened;
      return json(401, { code: 'UNAUTHENTICATED', message: '' });
    }
    if (bearer(call) === 'Bearer access-1') return json(401, { code: 'UNAUTHENTICATED', message: '' });
    return json(200, {});
  });
  restore = f.restore;
  const slow = request('/late');
  await request('/fast');
  late.release();
  await slow;
  assert.equal(f.calls.filter(isRefresh).length, 1);
});

test('재발급이 401(REFRESH_TOKEN_INVALID)이면 저장소를 비우고 로그인 만료로 끝낸다', async () => {
  const f = fakeFetch((call) =>
    isRefresh(call) ? json(401, { code: 'REFRESH_TOKEN_INVALID', message: '' }) : json(401, { code: 'UNAUTHENTICATED', message: '' }),
  );
  restore = f.restore;
  const results = await Promise.allSettled([request('/admin/dashboard'), request('/admin/issues')]);
  for (const result of results) {
    assert.equal(result.status, 'rejected');
    assert.equal((result as PromiseRejectedResult).reason.code, 'SESSION_ENDED');
  }
  assert.equal(f.calls.filter(isRefresh).length, 1);
  assert.equal(getSession(), null);
  assert.equal(storage.map.has(SESSION_KEY), false);
  assert.equal(takeEndReason(), 'expired', '로그인 화면은 01c 로 연다');
});

test('새 토큰으로 다시 보낸 요청도 401 이면(로그아웃된 로그인) 더 갱신하지 않고 끝낸다', async () => {
  const f = fakeFetch((call) => (isRefresh(call) ? json(200, { tokens: tokens(2) }) : json(401, { code: 'UNAUTHENTICATED', message: '' })));
  restore = f.restore;
  await assert.rejects(request('/admin/dashboard'), { code: 'SESSION_ENDED' });
  assert.equal(f.calls.length, 3, '요청, 재발급, 다시 보내기 세 번뿐');
  assert.equal(getSession(), null);
});

test('재발급이 네트워크 오류면 로그인은 그대로 두고 오류를 화면에 넘긴다', async () => {
  const f = fakeFetch((call) => {
    if (isRefresh(call)) throw new TypeError('끊김');
    return json(401, { code: 'UNAUTHENTICATED', message: '' });
  });
  restore = f.restore;
  await assert.rejects(request('/admin/dashboard'), { code: 'NETWORK_ERROR', status: 0 });
  assert.equal(getSession()?.accessToken, 'access-1');
});

test('refresh 기한(로그인한 때부터 8시간)이 지났으면 서버에 묻지 않고 로그인을 끝낸다', async () => {
  const loginAt = Date.now() - 9 * 3_600_000;
  startSession({ ...tokens(1, loginAt), refreshTokenExpiresAt: new Date(loginAt + 8 * 3_600_000).toISOString() }, operator);
  const f = fakeFetch(() => json(401, { code: 'UNAUTHENTICATED', message: '' }));
  restore = f.restore;
  await assert.rejects(request('/admin/dashboard'), { code: 'SESSION_ENDED' });
  assert.equal(f.calls.length, 0, '첫 요청도 보내지 않는다');
  assert.equal(takeEndReason(), 'expired');
});

test('로그인 정보가 없으면 보내지 않고 SESSION_ENDED, 로그인 전 API(auth false)는 토큰 없이 보낸다', async () => {
  const f = fakeFetch(() => json(200, {}));
  restore = f.restore;
  storage.map.clear();
  memoryStorage();
  await assert.rejects(request('/admin/dashboard'), { code: 'SESSION_ENDED', status: 401 });
  assert.equal(f.calls.length, 0);
  await request('/admin/auth/login', { method: 'POST', body: { loginId: 'a', password: 'b' }, auth: false });
  assert.equal(f.calls[0].headers.Authorization, undefined);
});

test('403 은 재발급하지 않고 그대로 넘긴다(권한 부족과 로그인 안 함을 나눔)', async () => {
  const f = fakeFetch(() => json(403, { code: 'FORBIDDEN', message: '권한이 없어요.' }));
  restore = f.restore;
  await assert.rejects(request('/admin/transfers/1/return-retry', { method: 'POST', body: {} }), { code: 'FORBIDDEN', status: 403 });
  assert.equal(f.calls.length, 1);
  assert.ok(getSession());
});

test('재발급을 기다리는 사이 로그아웃하고 다른 계정으로 로그인하면, 옛 로그인의 새 토큰을 저장하지 않는다', async () => {
  const refreshGate = gate();
  const f = fakeFetch(async (call) => {
    if (isRefresh(call)) {
      await refreshGate.opened;
      return json(200, { tokens: tokens(99) });
    }
    return bearer(call) === 'Bearer access-1' ? json(401, { code: 'UNAUTHENTICATED', message: '' }) : json(200, {});
  });
  restore = f.restore;
  const old = request('/admin/dashboard');
  while (!f.calls.some(isRefresh)) await new Promise((r) => setTimeout(r, 1));
  endSession('logout');
  startSession(tokens(5), { name: '박조회', role: 'VIEWER' });
  refreshGate.release();
  await assert.rejects(old, { code: 'SESSION_ENDED' });
  assert.equal(getSession()?.accessToken, 'access-5');
  assert.deepEqual(getSession()?.operator, { name: '박조회', role: 'VIEWER' });
});

test('재발급 200 응답에 tokens 가 없거나 모양이 틀리면 저장하지 않고 로그인을 끝낸다', async () => {
  const f = fakeFetch((call) => (isRefresh(call) ? json(200, { tokens: { accessToken: 'x' } }) : json(401, { code: 'UNAUTHENTICATED', message: '' })));
  restore = f.restore;
  await assert.rejects(request('/admin/dashboard'), { code: 'SESSION_ENDED' });
  assert.equal(getSession(), null);
  assert.equal(takeEndReason(), 'expired');
});

// 계정이 바뀐 뒤 늦게 온 응답. 요청을 시작한 로그인과 지금 로그인이 다르면 B 의 토큰을 쓰지도, B 의 로그인을 끝내지도 않는다
const viewer = { name: '박조회', role: 'VIEWER' as const };
const RETRY_PATH = '/admin/transfers/7/return-retry';
const unauthenticated = () => json(401, { code: 'UNAUTHENTICATED', message: '' });

function switchToB() {
  endSession('logout');
  startSession(tokens(5), viewer);
}

function assertBKept() {
  assert.equal(getSession()?.accessToken, 'access-5');
  assert.deepEqual(getSession()?.operator, viewer);
}

test('A 의 재반환 요청이 늦게 401 을 받았을 때 B 로 로그인해 있으면, B 의 토큰으로 다시 보내지 않고 SESSION_ENDED 로 끝낸다', async () => {
  const late = gate();
  const f = fakeFetch(async (call) => {
    if (bearer(call) === 'Bearer access-1') {
      await late.opened;
      return unauthenticated();
    }
    return json(200, {});
  });
  restore = f.restore;
  const old = request(RETRY_PATH, { method: 'POST', body: { reason: 'A 가 적은 이유' } });
  switchToB();
  late.release();
  await assert.rejects(old, { code: 'SESSION_ENDED' });
  assert.deepEqual(f.calls.map(bearer), ['Bearer access-1'], 'A 의 토큰으로 한 번 보낸 것뿐');
  assertBKept();
});

test('같은 운영자가 다시 로그인한 것도 다른 로그인으로 본다', async () => {
  const late = gate();
  const f = fakeFetch(async (call) => {
    if (bearer(call) === 'Bearer access-1') {
      await late.opened;
      return unauthenticated();
    }
    return json(200, {});
  });
  restore = f.restore;
  const old = request(RETRY_PATH, { method: 'POST', body: { reason: '확인' } });
  endSession('logout');
  startSession(tokens(5), operator);
  late.release();
  await assert.rejects(old, { code: 'SESSION_ENDED' });
  assert.equal(f.calls.length, 1);
});

test('A 의 재발급이 늦게 401 이어도 B 의 로그인은 그대로 둔다', async () => {
  const refreshGate = gate();
  const f = fakeFetch(async (call) => {
    if (isRefresh(call)) await refreshGate.opened;
    return unauthenticated();
  });
  restore = f.restore;
  const old = request(RETRY_PATH, { method: 'POST', body: { reason: '확인' } });
  while (!f.calls.some(isRefresh)) await new Promise((r) => setTimeout(r, 1));
  switchToB();
  refreshGate.release();
  await assert.rejects(old, { code: 'SESSION_ENDED' });
  assert.equal(f.calls.length, 2, '다시 보내지 않는다');
  assertBKept();
});

test('재발급 뒤 다시 보낸 A 의 요청이 늦게 401 이어도 B 의 로그인은 그대로 둔다', async () => {
  const retryGate = gate();
  const f = fakeFetch(async (call) => {
    if (isRefresh(call)) return json(200, { tokens: tokens(2) });
    if (bearer(call) === 'Bearer access-2') await retryGate.opened;
    return unauthenticated();
  });
  restore = f.restore;
  const old = request('/admin/dashboard');
  while (!f.calls.some((call) => bearer(call) === 'Bearer access-2')) await new Promise((r) => setTimeout(r, 1));
  switchToB();
  retryGate.release();
  await assert.rejects(old, { code: 'SESSION_ENDED' });
  assertBKept();
});

test('A 의 재발급이 끝나지 않았어도 B 의 401 은 B 의 refresh 로 재발급한다', async () => {
  const refreshGate = gate();
  const f = fakeFetch(async (call) => {
    if (isRefresh(call)) {
      if ((call.body as { refreshToken: string }).refreshToken === 'refresh-5') return json(200, { tokens: tokens(6) });
      await refreshGate.opened;
      return json(200, { tokens: tokens(99) });
    }
    return bearer(call) === 'Bearer access-6' ? json(200, { ok: true }) : unauthenticated();
  });
  restore = f.restore;
  const old = request('/admin/dashboard');
  while (!f.calls.some(isRefresh)) await new Promise((r) => setTimeout(r, 1));
  switchToB();
  const mine = request<{ ok: boolean }>('/admin/issues');
  setTimeout(refreshGate.release, 20);
  assert.deepEqual(await mine, { ok: true });
  await assert.rejects(old, { code: 'SESSION_ENDED' });
  assert.equal(getSession()?.accessToken, 'access-6');
  assert.deepEqual(getSession()?.operator, viewer);
});

test('A 의 재발급이 B 의 재발급보다 먼저 끝나도 B 의 재발급은 한 번만 한다', async () => {
  const gateA = gate();
  const gateB = gate();
  const f = fakeFetch(async (call) => {
    if (isRefresh(call)) {
      if ((call.body as { refreshToken: string }).refreshToken === 'refresh-1') {
        await gateA.opened;
        return json(200, { tokens: tokens(2) });
      }
      await gateB.opened;
      return json(200, { tokens: tokens(6) });
    }
    return bearer(call) === 'Bearer access-6' ? json(200, {}) : unauthenticated();
  });
  restore = f.restore;
  const settle = () => new Promise((r) => setTimeout(r, 10));
  const old = request('/admin/dashboard');
  await settle();
  switchToB();
  const first = request('/admin/dashboard');
  await settle();
  gateA.release();
  await assert.rejects(old, { code: 'SESSION_ENDED' });
  const second = request('/admin/issues'); // B 가 아직 받는 중일 때 온 두 번째 401
  await settle();
  gateB.release();
  await Promise.all([first, second]);
  assert.deepEqual(
    f.calls.filter(isRefresh).map((call) => (call.body as { refreshToken: string }).refreshToken),
    ['refresh-1', 'refresh-5'],
  );
  assert.equal(getSession()?.accessToken, 'access-6');
});

test('응답을 기다리는 사이 부른 쪽이 본문 객체를 고쳐도 처음 내용으로 다시 보낸다', async () => {
  const f = fakeFetch((call) => {
    if (isRefresh(call)) return json(200, { tokens: tokens(2) });
    return bearer(call) === 'Bearer access-1' ? unauthenticated() : json(200, {});
  });
  restore = f.restore;
  const body = { reason: '처음 적은 이유' };
  const sending = request(RETRY_PATH, { method: 'POST', body });
  body.reason = '고친 이유';
  await sending;
  const sent = f.calls.filter((call) => !isRefresh(call));
  assert.deepEqual(sent.map((call) => call.body), [{ reason: '처음 적은 이유' }, { reason: '처음 적은 이유' }]);
});
