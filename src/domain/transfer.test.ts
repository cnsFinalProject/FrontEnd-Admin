import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AdminTransfer } from '../types/lookups.ts';
import { elapsedText, kindText, transferView } from './transfer.ts';

const at = '2026-12-19T04:45:02Z';
const now = Date.parse(at) + 47 * 60_000;
const view = (over: Record<string, unknown>) =>
  transferView({ requestNo: 'T-1', kind: 'REPAY', amount: 30_000, status: 'FAILED', failureCode: null, requestedAt: at, completedAt: null, ...over } as AdminTransfer, now);

test('확인 중은 실패가 아니라고 말하고 몇 분째인지 보인다. 반환 보류일 때 거짓이 되는 말은 하지 않는다', () => {
  const got = view({ status: 'CONFIRMING' });
  assert.deepEqual([got.label, got.tone, got.summary, got.failure], ['확인 중', 'blue', '47분째 확인 중이에요', null]);
  assert.match(got.headline, /실패가 아니에요/);
  assert.doesNotMatch([got.headline, ...got.lines].join(' '), /저절로|1분마다|은행 답을 기다려요/);
  assert.match(got.lines.join(' '), /반환 보류일 수 있어요/);
});

test('지난 시간: 1분 전과 어긋난 시계는 빈 글', () => {
  const after = (minutes: number) => elapsedText(at, Date.parse(at) + minutes * 60_000);
  assert.deepEqual([-5, 0.5, 1, 59, 60, 1439, 1440, 5000].map(after), ['', '', '1분째', '59분째', '1시간째', '23시간째', '1일째', '3일째']);
});

test('실패 이유와 다시 하는 말은 구분에 맞춘다', () => {
  const repay = view({ failureCode: 'INSUFFICIENT_BALANCE' });
  assert.deepEqual([repay.failure, repay.summary, repay.headline], ['잔액 부족', '빠져나간 돈은 없어요', '잔액이 모자라 보내지 못했어요']);
  assert.deepEqual(repay.lines, ['운영자가 할 일은 없어요. 잔액을 채우고 앱에서 다시 갚으면 돼요.']);
  assert.match(view({ kind: 'DISBURSE', failureCode: 'INSUFFICIENT_BALANCE' }).lines[0], /다시 보내면 돼요/);
});

test('돌려준 돈, 모르는 이유, 이유 없음에는 「빠져나간 돈은 없어요」라고 말하지 않는다', () => {
  assert.equal(view({ failureCode: 'DEPOSIT_REJECTED_RETURNED' }).summary, '보낸 사람 주계좌로 돌려줬어요');
  const unknown = ['NEW_REASON', 'toString', null].map((failureCode) => view({ failureCode }));
  assert.deepEqual(unknown.map((item) => item.failure), ['NEW_REASON', 'toString', '받지 못함']);
  for (const item of unknown) assert.doesNotMatch(item.summary, /빠져나간/);
});

test('모르는 상태와 구분은 받은 값 그대로', () => {
  assert.deepEqual([view({ status: 'RETURN_HELD' }).label, view({ status: 'RETURN_HELD' }).tone], ['RETURN_HELD', 'gry']);
  assert.deepEqual([kindText('DISBURSE'), kindText('REPAY'), kindText('NEW' as 'REPAY')], ['대여 송금', '갚기', 'NEW']);
  assert.equal(view({ status: 'COMPLETED' }).summary, '돈이 도착했어요');
});
