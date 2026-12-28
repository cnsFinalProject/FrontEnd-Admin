import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDay, formatKstDay, formatKstSecond, isDay } from './day.ts';

test('있는 날짜만 날짜로 본다', () => {
  assert.deepEqual(['2026-11-19', '2028-02-29', '2026-02-30', '2026-1-1', '', null].map(isDay), [true, true, false, false, false, false]);
});

test('날짜는 점으로 보이고, 시각은 한국 날짜로 바꾼다', () => {
  assert.equal(formatDay('2026-11-19'), '2026.11.19');
  assert.equal(formatDay('곧'), '—');
  assert.equal(formatKstDay('2026-11-18T15:00:00Z'), '2026.11.19');
  assert.equal(formatKstDay(null), '—');
  assert.deepEqual([formatKstSecond('2026-12-19T04:21:05Z'), formatKstSecond(null), formatKstSecond('곧')], ['2026.12.19 13:21:05', '—', '—']);
});
