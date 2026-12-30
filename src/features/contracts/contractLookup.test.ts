import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ContractPage } from '../../api/contracts.ts';
import type { AdminContractListResponse, AdminContractSummary } from '../../types/lookups.ts';
import { askMore, findByCondition, findByNumber, retryMore } from './contractLookup.ts';

/** 보낸 것과 비운 횟수를 센다. 보내면 답을 기다리는 상태가 된다 */
function lookup() {
  const sent: ContractPage[] = [];
  return {
    sent,
    resets: 0,
    isPending: false,
    variables: undefined as ContractPage | undefined,
    mutate(page: ContractPage) {
      sent.push(page);
      this.variables = page;
      this.isPending = true;
    },
    reset() {
      this.resets += 1;
      this.variables = undefined;
      this.isPending = false;
    },
  };
}

const none = { status: '', from: '', to: '' } as const;

test('문서번호는 앞뒤 빈칸을 지우고 번호만 보낸다. 답을 기다리는 동안 같은 번호는 한 번만', () => {
  const list = lookup();
  assert.equal(findByNumber(list, ' L-1 '), null);
  findByNumber(list, 'L-1');
  findByNumber(list, 'L-2');
  assert.deepEqual(list.sent.map((page) => page.filter), [{ contractNo: 'L-1' }, { contractNo: 'L-2' }]);
});

test('빈 번호, 덜 적은 날짜, 뒤집힌 기간은 보내지 않고 앞 결과를 지운다', () => {
  const list = lookup();
  assert.match(findByNumber(list, '  ') ?? '', /입력해 주세요/);
  assert.match(findByCondition(list, none, true) ?? '', /끝까지/);
  assert.match(findByCondition(list, { ...none, from: '2026-10-02', to: '2026-10-01' }, false) ?? '', /늦어요/);
  assert.deepEqual([list.sent.length, list.resets], [0, 3]);
});

test('문서번호는 50자까지 보내고, 넘으면 보내지 않고 앞 결과를 지운다', () => {
  const list = lookup();
  const longest = 'L'.repeat(50);
  assert.equal(findByNumber(list, longest), null);
  assert.match(findByNumber(list, `${longest}L`) ?? '', /50자까지/);
  assert.deepEqual([list.sent.map((page) => page.filter), list.resets], [[{ contractNo: longest }], 1]);
});

test('조건은 고른 것만 보내고, 하루만 고를 수 있다', () => {
  const list = lookup();
  findByCondition(list, none, false);
  findByCondition(list, { status: 'REPAYING', from: '2026-10-01', to: '2026-10-01' }, false);
  findByCondition(list, { status: 'REPAYING', from: '2026-10-01', to: '2026-10-01' }, false);
  assert.deepEqual(list.sent.map((page) => page.filter), [{}, { status: 'REPAYING', from: '2026-10-01', to: '2026-10-01' }]);
});

test('더 보기는 같은 조건에 앞줄을 넘기고, 기다리는 동안이나 끝 쪽에서는 보내지 않는다', () => {
  const list = lookup();
  const items = [{ contractId: 7 }] as AdminContractSummary[];
  const data: AdminContractListResponse = { items, totalCount: 2, nextCursor: 'n' };
  askMore(list, data);
  findByCondition(list, { ...none, status: 'COMPLETED' }, false);
  askMore(list, data);
  assert.equal(list.sent.length, 1);
  list.isPending = false;
  askMore(list, { ...data, nextCursor: null });
  askMore(list, data);
  askMore(list, data);
  assert.deepEqual(list.sent.slice(1), [{ filter: { status: 'COMPLETED' }, cursor: 'n', shown: items }]);
});

test('실패한 더 보기는 그대로 다시 보내거나, 같은 cursor 로 안 되면 처음부터 찾는다. 누를 때마다 한 번만', () => {
  const items = [{ contractId: 7 }] as AdminContractSummary[];
  const failed: ContractPage = { filter: { status: 'COMPLETED' }, cursor: 'n', shown: items };
  for (const [fromStart, expected] of [[false, failed], [true, { filter: failed.filter, cursor: null, shown: [] }]] as const) {
    const list = lookup();
    retryMore(list, fromStart);
    list.variables = failed;
    retryMore(list, fromStart);
    retryMore(list, fromStart);
    assert.deepEqual(list.sent, [expected]);
  }
});

test('더 보기를 기다리는 동안 같은 조건을 다시 찾으면 처음부터 찾는다', () => {
  const list = lookup();
  findByCondition(list, none, false);
  list.isPending = false;
  askMore(list, { items: [], totalCount: 1, nextCursor: 'n' });
  findByCondition(list, none, false);
  assert.deepEqual(list.sent.map((page) => page.cursor), [null, 'n', null]);
});
