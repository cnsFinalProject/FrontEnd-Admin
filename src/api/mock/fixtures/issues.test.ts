import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startSession } from '../../../lib/session.ts';
import { memoryStorage, tokens } from '../../../testing/fakes.ts';
import type { IssueKind } from '../../../types/operations.ts';
import { mockGetContract } from './contracts.ts';
import { mockIssues, mockRetryReturn } from './issues.ts';
import { mockGetTransfer, mockTransfers } from './transfers.ts';

/** 반환 보류를 관리자에게 어떤 값으로 주는지는 정해지지 않아 앱처럼 확인 중으로 둔다 */
const STATUS: Partial<Record<IssueKind, string>> = { DELAYED: 'CONFIRMING', RETURN_HELD: 'CONFIRMING', BANK_MAINTENANCE_WAIT: 'REQUESTED' };

test('이상 건의 번호는 모두 거래나 계약 목업에 있고 종류, 상태, 시각이 맞는다', () => {
  for (const issue of mockIssues()) {
    if (issue.type === 'DOCUMENT') {
      assert.equal(mockGetContract(issue.contractId!).contract.contractNo, issue.docNo);
      continue;
    }
    const { transfer } = mockGetTransfer(issue.requestNo!);
    assert.equal(transfer.kind, issue.type === 'TRANSFER' ? 'DISBURSE' : 'REPAY', issue.requestNo!);
    assert.equal(transfer.status, STATUS[issue.issueKind], issue.requestNo!);
    const gap = Date.parse(issue.since!) - Date.parse(transfer.requestedAt);
    assert.ok(gap >= 0 && gap < 60_000, `${issue.requestNo}: ${gap}`);
  }
});

test('거래 목업에 처리 중, 확인 중, 완료, 실패와 실패 이유가 모두 남아 있다', () => {
  const all = mockTransfers();
  for (const status of ['REQUESTED', 'CONFIRMING', 'COMPLETED', 'FAILED', 'RETURN_HELD']) assert.ok(all.some((item) => item.status === status), status);
  for (const code of ['INSUFFICIENT_BALANCE', 'DAILY_LIMIT_EXCEEDED', 'DEPOSIT_REJECTED_RETURNED', 'ACCOUNT_CLOSED', 'NEW_REASON']) assert.ok(all.some((item) => item.failureCode === code), code);
});

test('재반환해서 이상 건에서 빠지면 거래도 돌려준 것으로 바뀐다', () => {
  memoryStorage();
  startSession(tokens(1), { name: '김운영', role: 'ADMIN' });
  const held = mockIssues().find((issue) => issue.issueKind === 'RETURN_HELD')!;
  mockRetryReturn(held.targetId, '이유', '');
  assert.ok(!mockIssues().some((issue) => issue.targetId === held.targetId));
  assert.equal(mockGetTransfer(held.requestNo!).transfer.failureCode, 'DEPOSIT_REJECTED_RETURNED');
});
