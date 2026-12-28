import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDay, formatKstDay, formatKstSecond, isDay, isUtcTime } from './day.ts';

test('있는 날짜만 날짜로 본다', () => {
  assert.deepEqual(['2026-11-19', '2028-02-29', '2026-02-30', '2026-1-1', '', null].map(isDay), [true, true, false, false, false, false]);
});

test('명세의 시각(ISO-8601 UTC)은 초의 자리 수와 상관없이 받고, 틀린 값만 막는다', () => {
  const good = [
    '2026-12-09T05:30:00Z', '2026-12-09T05:30:00.1Z', '2026-12-09T05:30:00.123Z', '2026-12-09T05:30:00.123456Z', '2026-12-09T05:30:00.123456789Z',
    '2026-12-09T05:30Z', '2026-12-09T05:30:00+00:00', '2028-02-29T23:59:59Z',
  ];
  for (const at of good) {
    assert.equal(isUtcTime(at), true, at);
    assert.notEqual(formatKstSecond(at), '—', at);
  }
  const wrong = [
    '2026-02-30T10:00:00Z', '2027-02-29T10:00:00Z', '2026-13-01T10:00:00Z', '2026-12-09T24:00:00Z', '2026-12-09T05:60:00Z', '2026-12-09T05:30:00',
    '2026-12-09T14:30:00+09:00', '2026-12-09 05:30:00Z', '2026-12-09', '2026-12-09T05:30:00Z\n', '1', '', '곧', 1, null, undefined,
  ];
  for (const at of wrong) assert.equal(isUtcTime(at), false, String(at));
});

test('날짜는 점으로 보이고, 시각은 한국 날짜로 바꾼다', () => {
  assert.equal(formatDay('2026-11-19'), '2026.11.19');
  assert.equal(formatDay('곧'), '—');
  assert.equal(formatKstDay('2026-11-18T15:00:00Z'), '2026.11.19');
  assert.equal(formatKstDay(null), '—');
  assert.deepEqual([formatKstSecond('2026-12-19T04:21:05Z'), formatKstSecond(null), formatKstSecond('곧')], ['2026.12.19 13:21:05', '—', '—']);
});
