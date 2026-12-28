import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatWon, wonParts } from './money.ts';

test('만 원 단위로 보이고, 만 원으로 나누어떨어지지 않으면 원까지 모두 보인다', () => {
  const cases: [number | null, string][] = [
    [300_000, '30만 원'], [10_000_000, '1,000만 원'], [123_456, '12만 3,456원'], [100_001, '10만 1원'], [5_000, '5,000원'], [0, '0원'], [null, '—'],
  ];
  for (const [amount, text] of cases) assert.equal(formatWon(amount), text);
});

test('큰 숫자와 단위를 나눈다', () => {
  assert.deepEqual(wonParts(300_000), { value: '30', unit: '만 원' });
  assert.deepEqual(wonParts(123_456), { value: '12만 3,456', unit: '원' });
  assert.equal(wonParts(null), null);
});
