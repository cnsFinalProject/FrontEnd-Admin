import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockContracts } from './contracts.ts';
import { mockGetTransfer, mockTransfers } from './transfers.ts';

test('계약 상세에 보이는 요청번호는 모두 거래 조회로 찾아지고 금액이 같다', () => {
  for (const { contract, repayment } of mockContracts()) {
    if (repayment?.disburseRequestNo) assert.equal(mockGetTransfer(repayment.disburseRequestNo).transfer.amount, contract.amount);
    for (const item of repayment?.installments ?? []) if (item.requestNo) assert.equal(mockGetTransfer(item.requestNo).transfer.amount, item.amount);
  }
});

test('요청번호는 겹치지 않고, 끝까지 같은 번호만 찾는다', () => {
  const numbers = mockTransfers().map((item) => item.requestNo);
  assert.equal(new Set(numbers).size, numbers.length);
  for (const requestNo of ['T-20261219', 't-20261219-0412', '__proto__']) assert.throws(() => mockGetTransfer(requestNo), { code: 'TRANSFER_NOT_FOUND', status: 404 });
});
