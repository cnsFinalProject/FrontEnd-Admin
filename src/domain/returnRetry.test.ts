import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canRetryReturn, OUTCOMES, readReason, retryOutcome } from './returnRetry.ts';

const error = (status: number, code = 'X', result?: string) => ({ code, message: '', status, ...(result ? { details: { result } } : {}) });

test('이유는 앞뒤 빈칸을 지우고 1~200자', () => {
  assert.equal(readReason('  계좌 정지를 풀었다고 알려 옴 '), '계좌 정지를 풀었다고 알려 옴');
  assert.equal(readReason(' \n '), null);
  assert.equal(readReason('가'.repeat(200))?.length, 200);
  assert.equal(readReason('가'.repeat(201)), null);
});

test('버튼은 ADMIN 에게, 반환 보류 줄에만(확정 13)', () => {
  assert.equal(canRetryReturn('ADMIN', { issueKind: 'RETURN_HELD' }), true);
  for (const role of ['RISK_MANAGER', 'VIEWER', undefined] as const) assert.equal(canRetryReturn(role, { issueKind: 'RETURN_HELD' }), false);
  for (const issueKind of ['DELAYED', 'BANK_MAINTENANCE_WAIT', 'DOCUMENT_FAILED'] as const) assert.equal(canRetryReturn('ADMIN', { issueKind }), false);
});

test('실행 전에 거절된 것만 안 됐다고 말한다', () => {
  assert.equal(retryOutcome(error(503, 'AUDIT_LOG_FAILED')), 'audit-failed');
  assert.equal(retryOutcome(error(503, 'UPSTREAM_UNAVAILABLE', 'NOT_ACCEPTED')), 'not-accepted');
  assert.equal(retryOutcome(error(409, 'INVALID_STATE')), 'already-done');
  assert.equal(retryOutcome(error(403, 'FORBIDDEN')), 'forbidden');
  assert.equal(retryOutcome(error(400, 'VALIDATION_FAILED')), 'bad-reason');
  assert.equal(retryOutcome(error(429)), 'rejected');
});

test('접수됐는지 확실하지 않으면 모두 모름이고, 다시 하기를 주지 않는다', () => {
  const unsure = [
    error(503, 'UPSTREAM_UNAVAILABLE', 'UNKNOWN'), error(503, 'UPSTREAM_UNAVAILABLE'), error(500), error(502), error(504), error(408),
    error(0, 'TIMEOUT'), error(0, 'NETWORK_ERROR'), error(200, 'BAD_RESPONSE'),
  ];
  for (const e of unsure) assert.equal(retryOutcome(e), 'unknown', JSON.stringify(e));
  assert.equal(OUTCOMES.unknown.action, 'reload');
  const again = Object.entries(OUTCOMES).filter(([, v]) => v.action === 'retry' || v.action === 'check');
  assert.deepEqual(again.map(([k]) => k), ['audit-failed', 'not-accepted', 'bad-reason']);
});

test('돈이 움직이지 않았다고 단정하지 않고, 보내지 못한 때는 목록에서 확인하게 한다', () => {
  assert.ok(!JSON.stringify(OUTCOMES).includes('움직이지 않았'));
  assert.equal(OUTCOMES['not-accepted'].action, 'check');
  assert.ok(OUTCOMES['not-accepted'].lines.join().includes('목록에서'));
});

test('접수 안내는 목록에서 빠진 것을 돈이 돌아간 것으로 말하지 않는다', () => {
  const text = OUTCOMES.accepted.lines.join(' ');
  assert.ok(text.includes('빠져도 아직 처리 중일 수 있어요') && text.includes('거래에서'));
  assert.ok(!JSON.stringify(OUTCOMES).includes('성공하면 목록에서'));
});

test('반환 보류가 아닌 건(409)은 끝났다고 하지 않고, 모름은 답이 늦었다고 단정하지 않는다. 둘 다 거래에서 확인하게 한다', () => {
  assert.equal(OUTCOMES['already-done'].title, '지금은 재반환할 수 없는 건이에요');
  const done = OUTCOMES['already-done'].lines.join(' ');
  assert.ok(done.includes('아직 처리 중일 수 있어요') && done.includes('거래에서'));
  // 202 가 아닌 성공 응답도 모름이다
  assert.equal(retryOutcome(error(201, 'BAD_RESPONSE')), 'unknown');
  const unsure = OUTCOMES.unknown.lines.join(' ');
  assert.ok(!unsure.includes('제때') && unsure.includes('거래에서'));
});
