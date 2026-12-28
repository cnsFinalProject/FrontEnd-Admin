import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { mockIssueList } from '../api/mock/fixtures/issues.ts';
import { readIssueList, type IssueListView } from '../domain/issueList.ts';
import { fakeFetch, gate, json, memoryStorage, tokens } from '../testing/fakes.ts';
import { confirmReturns, getReturnRequests, markReturnSeen, sendReturn, startListRead } from './returnRequests.ts';
import { endSession, replaceTokens, startSession } from './session.ts';

const list = (over: Partial<IssueListView> = {}): IssueListView => ({ ...readIssueList(mockIssueList(''))!, ...over });
const held = list().issues.find((issue) => issue.issueKind === 'RETURN_HELD')!;
const id = held.targetId;
const state = () => getReturnRequests().get(id)?.state ?? null;
const accepted = () => json(202, { status: 'ACCEPTED' });
const unknown = () => json(503, { code: 'UPSTREAM_UNAVAILABLE', message: '', details: { result: 'UNKNOWN' } });
const login = (n: number) => startSession(tokens(n), { name: '김운영', role: 'ADMIN' });

let restore = () => {};
function answer(handler: () => Response | Promise<Response>) {
  const fake = fakeFetch(handler);
  restore = fake.restore;
  return fake.calls;
}

beforeEach(() => {
  memoryStorage();
  login(1);
});
afterEach(() => {
  endSession('logout');
  restore();
});

test('보내는 중에는 같은 송금을 다시 보내지 않고, 목록을 받아도 열지 않는다', async () => {
  const wait = gate();
  const calls = answer(async () => (await wait.opened, accepted()));
  const first = sendReturn(held, '이유');
  assert.equal(await sendReturn(held, '이유'), null);
  markReturnSeen(id);
  assert.equal(confirmReturns(list(), startListRead()), null);
  assert.equal(state(), 'sending');
  wait.release();
  assert.equal(await first, 'accepted');
  assert.equal(calls.length, 1);
});

for (const [name, reply, expected] of [['접수', accepted, 'accepted'], ['모름', unknown, 'unknown']] as const) {
  test(`${name}: 결과를 확인한 뒤에 시작한 목록이 와야 다시 연다`, async () => {
    const calls = answer(reply);
    assert.equal(await sendReturn(held, '이유'), expected);
    // 화면을 떠났다 돌아와 목록을 새로 받아도 결과를 확인하기 전이면 그대로다
    confirmReturns(list(), startListRead());
    assert.equal(state(), expected);
    const early = startListRead();
    markReturnSeen(id);
    confirmReturns(list(), early);
    assert.equal(state(), expected);
    assert.equal(await sendReturn(held, '이유'), null);
    assert.equal(calls.length, 1);
    assert.equal(confirmReturns(list(), startListRead())?.targetId, id);
    assert.equal(state(), null);
  });
}

test('송금 서비스가 답하지 않았거나 못 읽은 줄이 있으면 빠진 것으로 보지 않는다', async () => {
  answer(unknown);
  await sendReturn(held, '이유');
  markReturnSeen(id);
  const without = list().issues.filter((issue) => issue.targetId !== id);
  confirmReturns(list({ issues: [], sourcesDown: ['trade'], total: null }), startListRead());
  assert.equal(state(), 'unknown');
  confirmReturns(list({ issues: without, missing: 1, total: null }), startListRead());
  assert.equal(state(), 'unknown');
  assert.equal(confirmReturns(list({ issues: without }), startListRead()), null);
  assert.equal(state(), null);
});

test('실행되지 않았다는 답이면 기억하지 않는다', async () => {
  answer(() => json(503, { code: 'AUDIT_LOG_FAILED', message: '' }));
  assert.equal(await sendReturn(held, '이유'), 'audit-failed');
  assert.equal(state(), null);
});

test('로그아웃하거나 다시 로그인하면 지우고 늦은 답도 남기지 않는다. 토큰만 바뀌면 남긴다', async () => {
  const wait = gate();
  answer(async () => (await wait.opened, accepted()));
  const sent = sendReturn(held, '이유');
  replaceTokens(tokens(2));
  assert.equal(state(), 'sending');
  login(3);
  assert.equal(state(), null);
  wait.release();
  assert.equal(await sent, null);
  assert.equal(state(), null);
});

test('건수가 맞지 않는 목록에 없다고 빠진 것으로 보지 않는다', async () => {
  answer(accepted);
  await sendReturn(held, '이유');
  markReturnSeen(id);
  confirmReturns(list({ issues: [], total: null, mismatch: true }), startListRead());
  assert.equal(state(), 'accepted');
});
