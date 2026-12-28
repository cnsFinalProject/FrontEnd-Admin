import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { mockIssueList } from '../../api/mock/fixtures/issues.ts';
import { LIVE_QUERY } from '../../lib/liveQuery.ts';
import { getReturnRequests, markReturnSeen, sendReturn, unseenReturn } from '../../lib/returnRequests.ts';
import { endSession, startSession } from '../../lib/session.ts';
import { fakeFetch, gate, json, memoryStorage, tokens } from '../../testing/fakes.ts';
import { readIssues } from './readIssues.ts';

const held = mockIssueList('').items.find((issue) => issue.issueKind === 'RETURN_HELD')!;
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

/** 목록 조회를 하나씩 잡아 두는 서버 */
function server() {
  const reads: ReturnType<typeof gate>[] = [];
  const fake = fakeFetch(async ({ method }) => {
    if (method === 'POST') return json(202, { status: 'ACCEPTED' });
    const wait = gate();
    reads.push(wait);
    await wait.opened;
    return json(200, mockIssueList(''));
  });
  return { reads, restore: fake.restore };
}

/** 화면과 같은 조건: 이상 건 화면이 열려 있는 동안 */
function openScreen() {
  const client = new QueryClient();
  const observer = new QueryObserver(client, { queryKey: ['issues'], queryFn: readIssues, ...LIVE_QUERY });
  const close = observer.subscribe(() => {});
  const unseen = () => {
    const { data, error } = observer.getCurrentResult();
    return unseenReturn(getReturnRequests(), data !== undefined || error !== null);
  };
  return { observer, unseen, close: () => (close(), client.clear()) };
}

beforeEach(() => {
  memoryStorage();
  startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
});
afterEach(() => endSession('logout'));

test('떠난 사이 온 재반환 결과는 첫 목록이 온 뒤에 보이고, 확인하면 새 조회 1번으로 줄이 풀린다', async () => {
  const { reads, restore } = server();
  await sendReturn(held, '이유');
  const screen = openScreen();
  await tick();
  assert.equal(reads.length, 1);
  assert.equal(screen.unseen(), undefined);
  reads[0].release();
  await tick();
  assert.equal(screen.unseen()?.issue.targetId, held.targetId);

  markReturnSeen(held.targetId);
  const again = screen.observer.refetch();
  await tick();
  assert.equal(reads.length, 2);
  reads[1].release();
  assert.equal((await again).data?.stillHeld?.targetId, held.targetId);
  assert.equal(getReturnRequests().size, 0);
  screen.close();
  restore();
});

test('목록이 있는 채로 다시 읽는 중에 확인해도 새로 조회해 줄이 풀린다', async () => {
  const { reads, restore } = server();
  const screen = openScreen();
  await tick();
  reads[0].release();
  await tick();
  void screen.observer.refetch();
  await tick();
  await sendReturn(held, '이유');

  markReturnSeen(held.targetId);
  const again = screen.observer.refetch();
  await tick();
  assert.equal(reads.length, 3);
  // 확인하기 전에 시작한 조회의 답으로는 풀지 않는다
  reads[1].release();
  await tick();
  assert.equal(getReturnRequests().size, 1);
  reads[2].release();
  await again;
  assert.equal(getReturnRequests().size, 0);
  screen.close();
  restore();
});

test('첫 목록을 불러오지 못해도 결과를 보이고, 확인하면 다시 조회한다', async () => {
  let fail = true;
  const { restore } = fakeFetch(({ method }) => (method === 'POST' ? json(202, { status: 'ACCEPTED' }) : fail ? json(500, { code: 'X', message: '' }) : json(200, mockIssueList(''))));
  await sendReturn(held, '이유');
  const screen = openScreen();
  await tick();
  assert.ok(screen.observer.getCurrentResult().error);
  assert.ok(screen.unseen());
  fail = false;
  markReturnSeen(held.targetId);
  await screen.observer.refetch();
  assert.equal(getReturnRequests().size, 0);
  screen.close();
  restore();
});
