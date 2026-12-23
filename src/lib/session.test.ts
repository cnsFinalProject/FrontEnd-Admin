import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { memoryStorage, tokens } from '../testing/fakes.ts';
import { endSession, endSessionAtExpiry, getSession, isRefreshExpired, replaceTokens, SESSION_KEY, startSession, subscribeSession, takeEndReason } from './session.ts';

const operator = { name: '김운영', role: 'RISK_MANAGER' as const };
let storage: ReturnType<typeof memoryStorage>;

beforeEach(() => {
  storage = memoryStorage();
  takeEndReason();
});

test('로그인 정보는 한 키에 JSON 으로 두고, 다시 읽어도 같다', () => {
  startSession(tokens(1), operator);
  assert.deepEqual(JSON.parse(storage.map.get(SESSION_KEY)!).operator, operator);
  memoryStorage().map.set(SESSION_KEY, storage.map.get(SESSION_KEY)!);
  assert.equal(getSession()?.refreshToken, 'refresh-1');
});

test('모양이 깨진 값이나 모르는 역할은 버리고 저장소에서도 지운다', () => {
  for (const raw of ['{깨짐', JSON.stringify({ ...tokens(1), operator: { name: 'x', role: 'SUPER' } })]) {
    const s = memoryStorage();
    s.map.set(SESSION_KEY, raw);
    assert.equal(getSession(), null);
    assert.equal(s.map.has(SESSION_KEY), false);
  }
});

test('토큰을 바꿔도 이름과 역할은 남고, 로그인이 없으면 아무것도 저장하지 않는다', () => {
  replaceTokens(tokens(9));
  assert.equal(storage.map.size, 0);
  startSession(tokens(1), operator);
  replaceTokens(tokens(2));
  assert.equal(getSession()?.accessToken, 'access-2');
  assert.deepEqual(getSession()?.operator, operator);
});

test('끝낸 이유는 한 번만 읽히고, 끝내면 구독자에게 알린다', () => {
  let calls = 0;
  const off = subscribeSession(() => (calls += 1));
  startSession(tokens(1), operator);
  endSession('expired');
  off();
  assert.equal(calls, 2);
  assert.equal(storage.map.size, 0);
  assert.equal(takeEndReason(), 'expired');
  assert.equal(takeEndReason(), null);
});

test('refresh 기한: 지난 시각, 읽을 수 없는 시각은 지난 것으로 본다', () => {
  const now = Date.parse('2027-01-05T09:00:00Z');
  const base = { ...tokens(1), operator };
  assert.equal(isRefreshExpired({ ...base, refreshTokenExpiresAt: '2027-01-05T09:00:01Z' }, now), false);
  assert.equal(isRefreshExpired({ ...base, refreshTokenExpiresAt: '2027-01-05T09:00:00Z' }, now), true);
  assert.equal(isRefreshExpired({ ...base, refreshTokenExpiresAt: 'nope' }, now), true);
});

const HOUR = 3_600_000;
const loginAs = (n: number, refreshTokenExpiresAt: string) => {
  startSession({ ...tokens(n), refreshTokenExpiresAt }, operator);
  return getSession()!;
};

test('기한 예약: 기한이 되면 끝내고, 예약을 지우면 끝내지 않는다', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2027-01-05T00:00:00Z') });
  endSessionAtExpiry(loginAs(1, '2027-01-05T08:00:00Z'));
  t.mock.timers.tick(8 * HOUR - 1);
  assert.ok(getSession());
  t.mock.timers.tick(1);
  assert.equal(getSession(), null);
  assert.equal(takeEndReason(), 'expired');

  const cancel = endSessionAtExpiry(loginAs(2, '2027-01-05T16:00:00Z'));
  cancel();
  t.mock.timers.tick(9 * HOUR);
  assert.ok(getSession());
});

test('기한 예약: 기한 값이 없거나 읽을 수 없거나 지났으면 바로 끝낸다(로그인 화면과 첫 화면이 서로 보내지 않게)', () => {
  for (const until of [undefined as unknown as string, 'nope', '2020-01-01T00:00:00Z']) {
    endSessionAtExpiry(loginAs(1, until));
    assert.equal(getSession(), null);
    assert.equal(takeEndReason(), 'expired');
  }
});

test('기한 예약: PC 시계가 늦어 남은 시간이 setTimeout 최대값을 넘어도 바로 끝내지 않는다', async () => {
  const cancel = endSessionAtExpiry(loginAs(1, new Date(Date.now() + 30 * 24 * HOUR).toISOString()));
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(getSession());
  cancel();
});
