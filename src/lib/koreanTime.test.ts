import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clock, dayAndTime, elapsedText, monthName, sinceText } from './koreanTime.ts';

test('한국 시각으로 보인다. 달도 한국 기준이다', () => {
  assert.equal(dayAndTime('2026-12-19T05:32:00Z'), '12월 19일 14:32');
  assert.equal(clock('2026-12-19T15:00:00Z'), '00:00');
  assert.equal(monthName('2026-12-31T15:00:00Z'), '1월');
  assert.equal(dayAndTime('x'), '—');
});

test('멈춘 시각은 같은 날이면 시각만, 아니면 날짜까지', () => {
  const asOf = '2026-12-19T05:32:00Z';
  assert.equal(sinceText('2026-12-19T02:20:00Z', asOf), '11:20부터');
  assert.equal(sinceText('2026-12-18T03:32:00Z', asOf), '12.18 12:32부터');
  assert.equal(sinceText('2026-12-18T15:30:00Z', asOf), '00:30부터');
  assert.equal(sinceText(null, asOf), '—');
  assert.equal(elapsedText(null), '—');
});

test('지난 시간', () => {
  assert.deepEqual([59, 60, 34 * 60, 3 * 3600 + 12 * 60, 26 * 3600].map(elapsedText), ['1분 미만', '1분', '34분', '3시간 12분', '26시간']);
});
