import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY, formatKst, orEmpty } from './format.ts';

test('UTC 를 한국 시각으로 바꾼다(날이 넘어가는 때, 자정)', () => {
  assert.equal(formatKst('2026-10-02T00:15:00Z'), '2026.10.02 09:15');
  assert.equal(formatKst('2026-12-31T15:00:00Z'), '2027.01.01 00:00');
});

test('값이 없거나 못 읽으면 「—」', () => {
  assert.equal(formatKst(null), EMPTY);
  assert.equal(formatKst('깨짐'), EMPTY);
});

test('가린 값은 그대로, null 과 빈 글은 「—」', () => {
  assert.deepEqual([orEmpty('박*윤'), orEmpty(null), orEmpty('')], ['박*윤', EMPTY, EMPTY]);
});
