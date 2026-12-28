import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isHeldEnter, isRepeatClick } from './repeatPress.ts';

test('한 번 누름과 키보드 누름은 지나가고, 이어서 누른 두 번째부터 막는다', () => {
  assert.deepEqual([0, 1, 2, 3].map((detail) => isRepeatClick({ detail })), [false, false, true, true]);
});

test('Enter 를 누르고 있을 때만 막고, 글자를 누르고 있는 것은 막지 않는다', () => {
  assert.equal(isHeldEnter({ key: 'Enter', repeat: false }), false);
  assert.equal(isHeldEnter({ key: 'Enter', repeat: true }), true);
  assert.equal(isHeldEnter({ key: 'a', repeat: true }), false);
});
