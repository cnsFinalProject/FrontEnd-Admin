import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MutationObserver, onlineManager, QueryClient } from '@tanstack/react-query';
import { gate } from '../testing/fakes.ts';
import { AUDITED_LOOKUP } from './auditedLookup.ts';

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

function lookup<Result>(mutationFn: (q: string) => Promise<Result>) {
  const client = new QueryClient();
  const observer = new MutationObserver<Result, unknown, string>(client, { ...AUDITED_LOOKUP, mutationFn });
  const unsubscribe = observer.subscribe(() => {});
  return { client, observer, unsubscribe };
}

test('새로 찾으면 이전 결과가 바로 사라지고, 늦게 온 앞 답이 새 답을 덮지 않는다', async () => {
  const slow = gate();
  const { observer, unsubscribe } = lookup(async (q) => {
    if (q === 'slow') await slow.opened;
    return q;
  });
  await observer.mutate('first');
  const late = observer.mutate('slow');
  assert.equal(observer.getCurrentResult().data, undefined);
  await observer.mutate('new');
  slow.release();
  await late;
  await settle();
  assert.equal(observer.getCurrentResult().data, 'new');
  unsubscribe();
});

test('처음으로 돌아간 뒤 늦게 온 답은 보이지 않는다', async () => {
  const slow = gate();
  const { observer, unsubscribe } = lookup(async (q) => {
    await slow.opened;
    return q;
  });
  const late = observer.mutate('slow');
  observer.reset();
  slow.release();
  await late;
  await settle();
  assert.equal(observer.getCurrentResult().status, 'idle');
  unsubscribe();
});

test('실패해도 저절로 다시 부르지 않는다(조회 기록이 더 남지 않게)', async () => {
  let calls = 0;
  const { observer, unsubscribe } = lookup(async () => {
    calls += 1;
    throw new Error('503');
  });
  await assert.rejects(observer.mutate('q'));
  assert.equal(calls, 1);
  unsubscribe();
});

test('화면을 떠나면 받은 결과를 남겨 두지 않는다', async () => {
  const { client, observer, unsubscribe } = lookup(async (q) => q);
  await observer.mutate('q');
  assert.equal(client.getMutationCache().getAll().length, 1);
  unsubscribe();
  await settle();
  assert.equal(client.getMutationCache().getAll().length, 0);
});

test('인터넷이 끊긴 때도 기다리지 않고 바로 부른다', async () => {
  let calls = 0;
  const { observer, unsubscribe } = lookup(async () => void (calls += 1));
  onlineManager.setOnline(false);
  try {
    void observer.mutate('q');
    await settle();
    assert.equal(calls, 1);
  } finally {
    onlineManager.setOnline(true);
    unsubscribe();
  }
});
