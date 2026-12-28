import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AdminContract, AdminContractDetailResponse, AdminInstallment, AdminRepayment, ContractStatus } from '../types/lookups.ts';
import { contractStatus, contractSummary, disburseView, installmentStatus, listTitle, methodText, noInstallments, openRequestText, splitText, STATUS_OPTIONS, versionText } from './contract.ts';

const repayment = (over: Partial<AdminRepayment> = {}): AdminRepayment => ({
  principal: 300_000, paid: 100_000, remaining: 200_000, disbursedAt: '2026-10-19T02:05:00Z', disburseRequestNo: 'T-1', installments: [], ...over,
});
const parts = (...rows: [string, AdminInstallment['status']][]): AdminInstallment[] =>
  rows.map(([label, status]) => ({ label, status, dueDate: '2026-11-19', amount: 1, paidAt: null, requestNo: null }));
const summary = (status: string, value: AdminRepayment | null) => {
  const { strong, rest } = contractSummary({ contract: { status } as AdminContract, repayment: value } as AdminContractDetailResponse);
  return strong + rest;
};

test('모르는 상태는 아는 상태로 바꾸지 않는다', () => {
  assert.deepEqual(contractStatus('REPAYING'), { label: '상환 중', tone: 'grn' });
  assert.deepEqual(contractStatus('DISBURSING'), { label: '보내는 중', tone: 'blue' });
  assert.deepEqual(contractStatus('NEW_ONE' as ContractStatus), { label: 'NEW_ONE', tone: 'gry' });
  assert.equal(contractStatus('toString' as ContractStatus).label, 'toString');
  assert.equal(installmentStatus('SUPERSEDED' as 'PAID').label, 'SUPERSEDED');
  assert.equal(summary('NEW_ONE', repayment()), '');
});

test('상태 고르기에는 상태 11개가 서로 다른 이름으로 있다', () => {
  assert.equal(STATUS_OPTIONS.length, 11);
  assert.equal(new Set(STATUS_OPTIONS.map((option) => option.label)).size, 11);
});

test('차례로 갚은 때만 「N회차까지」라고 말한다', () => {
  assert.equal(summary('REPAYING', repayment({ installments: parts(['1', 'PAID'], ['2', 'SCHEDULED'], ['3', 'SCHEDULED']) })), '3회차 중 1회차까지 갚았어요');
  assert.equal(summary('REPAYING', repayment({ installments: parts(['1', 'PAID'], ['2-1', 'PAID'], ['2-2', 'SCHEDULED']) })), '회차 3개 중 2개를 갚았어요');
  assert.equal(summary('REPAYING', repayment({ installments: parts(['1', 'SCHEDULED'], ['2', 'PAID']) })), '회차 2개 중 1개를 갚았어요');
  assert.equal(summary('REPAYING', repayment({ installments: parts(['1', 'SCHEDULED']) })), '아직 갚은 회차가 없어요');
  assert.equal(summary('REPAYING', repayment({ installments: parts(['1', 'PAID'], ['2', 'OVERDUE']) })), '연체된 회차가 1개 있어요. 2회차 중 1회차까지 갚았어요');
});

test('송금 서비스가 답하지 않으면 회차 이야기를 하지 않는다', () => {
  assert.equal(summary('REPAYING', null), '약속한 돈을 갚고 있어요');
  assert.equal(splitText(null), '');
});

test('도착은 확정된 시각이 있을 때만 말한다', () => {
  const none = { disbursedAt: null, disburseRequestNo: null };
  assert.equal(disburseView('REPAYING', repayment()).label, '도착');
  assert.equal(disburseView('DISBURSING', repayment({ disbursedAt: null })).label, '도착 전');
  assert.equal(disburseView('CONCLUDED', repayment({ disbursedAt: null })).label, '도착 전');
  assert.equal(disburseView('CONCLUDED', repayment(none)).label, '보내기 전');
  assert.equal(disburseView('REPAYING', repayment(none)).label, '확인 필요');
  assert.equal(disburseView('ENDED', repayment(none)).label, '보내지 않음');
  assert.equal(disburseView('CANCELLED', repayment({ disbursedAt: null })).label, '도착 안 함');
  assert.match(summary('DISBURSING', repayment({ disbursedAt: null })), /아직 도착하지 않았어요/);
  assert.equal(summary('DISBURSING', repayment()), '대여 송금이 도착했어요');
});

test('보내는 중인데 송금 서비스가 답하지 않으면 도착 여부를 말하지 않는다', () => {
  assert.equal(summary('DISBURSING', null), '대여 송금 상태를 불러오지 못했어요. 도착했는지 아직 알 수 없어요');
  assert.match(summary('DISBURSING', repayment({ disbursedAt: null })), /거래에서 지금 상태를 봐요/);
  const noNumber = repayment({ disbursedAt: null, disburseRequestNo: null });
  assert.equal(summary('DISBURSING', noNumber), '대여 송금이 아직 도착하지 않았어요.');
  assert.equal(disburseView('DISBURSING', noNumber).note, '요청번호를 받지 못했어요');
});

test('송금이 도착했거나 상환이 시작됐으면 빈 회차를 「송금이 끝나면 생겨요」라고 말하지 않는다', () => {
  const before = repayment({ disbursedAt: null });
  for (const got of [noInstallments('DISBURSING', repayment()), noInstallments('REPAYING', repayment()), noInstallments('REPAYING', before), noInstallments('COMPLETED', before)]) {
    assert.deepEqual([got.title, got.missing], ['회차를 받지 못했어요', true]);
  }
  assert.match(noInstallments('DISBURSING', before).line, /끝나면 회차가 생겨요/);
  assert.equal(noInstallments('CANCELLED', before).title, '회차가 없어요');
});

test('버전, 체결 방식, 열린 요청, 회차 수', () => {
  assert.deepEqual([versionText(0), versionText(2)], ['체결 전', '2판']);
  assert.deepEqual([methodText('QR'), methodText('INVITE'), methodText('NEW'), methodText(null)], ['대면 계약', '비대면 계약', 'NEW', null]);
  assert.equal(openRequestText({ openCancelRequest: false, openChangeRequest: false }), '없음');
  assert.equal(openRequestText({ openCancelRequest: true, openChangeRequest: true }), '취소, 변경 요청');
  assert.equal(splitText(repayment({ installments: parts(['1', 'PAID']) })), '한 번에 갚기');
  assert.equal(splitText(repayment({ installments: parts(['1', 'PAID'], ['2', 'PAID']) })), '2번에 나눠 갚기');
});

test('목록 제목은 찾은 조건을 따른다', () => {
  assert.deepEqual([listTitle({ contractNo: 'L-1' }), listTitle({ status: 'REPAYING' }), listTitle({ from: '2026-10-01' })], ['검색 결과', '상환 중 계약', '계약']);
});
