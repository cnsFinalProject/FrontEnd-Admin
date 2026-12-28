import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ContractFilter } from '../../../types/lookups.ts';
import { mockContracts, mockGetContract, mockListContracts } from './contracts.ts';

const list = (filter: ContractFilter, cursor?: string) => mockListContracts({ ...filter, cursor, size: 20 });

test('목업 목록: 피그마 05 의 조건이면 6건이고, 문서번호는 처음 번호와 -2 로 끝까지 맞아야 찾는다', () => {
  assert.equal(list({ status: 'REPAYING', from: '2026-10-01', to: '2026-10-31' }).totalCount, 6);
  assert.equal(list({ contractNo: 'L-20261008-0009' }).items[0].contractId, 5009);
  assert.equal(list({ contractNo: 'L-20261008-0009-2' }).items[0].contractNo, 'L-20261008-0009');
  for (const contractNo of ['L-20261008-0009-3', 'L-20261008', 'null', '__proto__']) assert.equal(list({ contractNo }).totalCount, 0, contractNo);
});

test('목업 목록: 기간은 만든 한국 날짜로, 양 끝을 넣는다', () => {
  assert.deepEqual(list({ from: '2026-10-19', to: '2026-10-19' }).items.map((item) => item.contractId), [5007]);
});

test('목업 목록: 쪽을 끝까지 넘기면 빠지거나 겹치지 않는다', () => {
  const ids: number[] = [];
  let cursor: string | null = null;
  do {
    const page = list({ status: 'COMPLETED' }, cursor ?? undefined);
    ids.push(...page.items.map((item) => item.contractId));
    cursor = page.nextCursor;
  } while (cursor);
  assert.equal(ids.length, 23);
  assert.equal(new Set(ids).size, 23);
});

test('목업 상세: 이름은 가린 값만, 회차 합계는 약속한 돈과 같고, 없는 계약은 404', () => {
  for (const { contract, repayment } of mockContracts()) {
    for (const party of [contract.lender, contract.borrower]) if (party?.nameMasked) assert.match(party.nameMasked, /^.\*.$/);
    if (repayment?.installments.length) {
      assert.equal(repayment.installments.reduce((sum, item) => sum + item.amount, 0), contract.amount, String(contract.contractNo));
    }
    assert.equal(contract.version === 0, contract.concludedAt === null, String(contract.contractNo));
  }
  assert.equal(new Set(mockContracts().map(({ contract }) => contract.contractId)).size, mockContracts().length);
  assert.throws(() => mockGetContract(1), { code: 'CONTRACT_NOT_FOUND', status: 404 });
  for (const id of [6071, 6076]) assert.deepEqual(mockGetContract(id).unavailable, ['trade']);
  assert.equal(mockGetContract(6076).contract.status, 'DISBURSING');
});
