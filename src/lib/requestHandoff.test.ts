import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handOff, takeHandoff } from './requestHandoff.ts';

test('넘긴 번호는 한 번만 꺼내지고, 방문 기록에 넣는 값에는 번호가 없다', () => {
  const state = handOff('T-20261219-0412');
  assert.doesNotMatch(JSON.stringify(state), /T-/);
  assert.equal(takeHandoff(state), 'T-20261219-0412');
  assert.equal(takeHandoff(state), null);
});

test('다른 방문의 값이나 빈 값으로는 꺼내지지 않는다', () => {
  const old = handOff('T-1');
  const now = handOff('T-2');
  for (const state of [old, null, undefined, 'x', {}, { handoff: null }]) assert.equal(takeHandoff(state), null);
  assert.equal(takeHandoff(now), 'T-2');
});
