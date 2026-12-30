import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { AUDITED_LOOKUP } from '../../lib/auditedLookup.ts';
import { gate } from '../../testing/fakes.ts';
import { backToSearch, findMember } from './memberLookup.ts';

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

/** 화면의 useAuditedLookup 과 같은 설정으로 부르고, 보낸 값을 센다 */
function lookup(answer: Promise<void> = Promise.resolve()) {
  const sent: string[] = [];
  const observer = new MutationObserver<string, unknown, string>(new QueryClient(), {
    ...AUDITED_LOOKUP,
    mutationFn: async (value) => {
      sent.push(value);
      await answer;
      return value;
    },
  });
  observer.subscribe(() => {});
  return {
    sent,
    get isPending() {
      return observer.getCurrentResult().isPending;
    },
    get variables() {
      return observer.getCurrentResult().variables;
    },
    get status() {
      return observer.getCurrentResult().status;
    },
    mutate: (value: string) => void observer.mutate(value),
    reset: () => observer.reset(),
  };
}

test('답을 기다리는 동안 같은 검색은 한 번만, 다른 검색은 바로 보낸다', async (t) => {
  const slow = gate();
  t.after(slow.release); // 실패해도 풀어야 시험이 멈추지 않는다
  const search = lookup(slow.opened);
  assert.equal(findMember(search, '20412'), null);
  assert.equal(findMember(search, ' 20412 '), null);
  findMember(search, '20418');
  await settle();
  assert.deepEqual(search.sent, ['20412', '20418']);
});

test('빈 값과 50자를 넘는 값은 보내지 않고 앞 결과를 지운다', async () => {
  const search = lookup();
  findMember(search, '20412');
  await settle();
  assert.equal(search.status, 'success');
  assert.match(findMember(search, '   ') ?? '', /입력해 주세요/);
  assert.equal(search.status, 'idle');
  const longest = 'a'.repeat(50);
  assert.equal(findMember(search, ` ${longest} `), null);
  await settle();
  assert.match(findMember(search, `${longest}a`) ?? '', /50자까지/);
  assert.equal(search.status, 'idle');
  assert.deepEqual(search.sent, ['20412', longest]);
});

test('상세를 기다리다 검색으로 돌아가면 늦게 온 상세가 열리지 않는다', async (t) => {
  const slow = gate();
  t.after(slow.release);
  const search = lookup();
  const detail = lookup(slow.opened);
  findMember(search, '20412');
  await settle();
  detail.mutate('20412');
  await settle();
  backToSearch(search, detail);
  slow.release();
  await settle();
  assert.equal(detail.status, 'idle');
  assert.equal(search.status, 'idle');
});
