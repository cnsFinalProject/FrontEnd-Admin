import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { memoryStorage, tokens } from '../testing/fakes.ts';
import { endSession, getSession, isRefreshExpired, replaceTokens, SESSION_KEY, startSession, subscribeSession, takeEndReason } from './session.ts';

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
