import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockIssues } from '../api/mock/fixtures/issues.ts';
import { ISSUE_KINDS, hasIssueFields, isGroupUncollected, isKnownIssue, issueNumber, issueSubject, kindNames, noneText, readIssues, uncollectedKinds } from './issue.ts';

const [documentIssue, heldIssue] = mockIssues();

test('종류는 네 가지, 지연 = 확인 중과 은행 점검 대기, 실패 = 반환 보류와 문서 PDF 실패(확정 42)', () => {
  const of = (group: string) => Object.values(ISSUE_KINDS).filter((k) => k.group === group).map((k) => k.label);
  assert.deepEqual(of('delayed'), ['확인 중', '은행 점검 대기']);
  assert.deepEqual(of('failed'), ['반환 보류', '문서 PDF 실패']);
});

test('문서 종류는 문서번호 앞 글자로 알고, 모르면 「문서」', () => {
  const name = (docNo: string | null) => issueSubject({ type: 'DOCUMENT', docNo });
  assert.deepEqual(['L-20261119-0042-2', 'R-20261119-0042-1', 'P-20261119-0042', 'H-20261119-0042', 'X-1', null].map(name), [
    '차용증', '영수증', '완납 확인서', '거래 내역 증명서', '문서', '문서',
  ]);
  assert.equal(issueSubject({ type: 'TRANSFER', docNo: null }), '대여 송금');
  assert.equal(issueSubject({ type: 'REPAYMENT', docNo: null }), '갚기');
});

test('번호는 송금이면 요청번호, 문서면 문서번호', () => {
  assert.equal(issueNumber(documentIssue), 'L-20261218-0018');
  assert.equal(issueNumber(heldIssue), 'T-20261219-0201');
});

test('필드가 빠지거나 종류와 대상이 어긋나면 받지 않는다', () => {
  assert.ok(hasIssueFields(heldIssue) && hasIssueFields(documentIssue));
  for (const key of Object.keys(heldIssue).filter((name) => !['since', 'elapsedSeconds'].includes(name))) assert.equal(hasIssueFields({ ...heldIssue, [key]: undefined }), false, key);
  for (const over of [{ type: 'DOCUMENT' }, { targetId: null }, { requestNo: null }, { reason: null }, { since: 1 }, { elapsedSeconds: '1' }, { elapsedSeconds: -1 }]) {
    assert.equal(hasIssueFields({ ...heldIssue, ...over }), false, JSON.stringify(over));
  }
  assert.equal(hasIssueFields({ ...documentIssue, docNo: null }), false);
  assert.equal(hasIssueFields({ ...documentIssue, contractId: null }), false);
});

test('필드는 다 있는데 모르는 종류면 아는 건이 아니다', () => {
  for (const issueKind of ['CHANGE_REJECTED', 'toString']) {
    assert.equal(hasIssueFields({ ...heldIssue, issueKind }), true);
    assert.equal(isKnownIssue({ ...heldIssue, issueKind }), false);
  }
});

// 설정(NOT_COLLECTED)에서 줄을 지워도 깨지지 않게 종류를 직접 넣어 본다
test('아직 모으지 않는 종류: 받은 건이 있으면 보이고, 서비스가 답하지 않았으면 못 불러옴이 먼저다', () => {
  const waiting = ['DELAYED', 'BANK_MAINTENANCE_WAIT'] as const;
  assert.deepEqual(uncollectedKinds([heldIssue], [], waiting), waiting);
  assert.deepEqual(uncollectedKinds([{ ...heldIssue, issueKind: 'DELAYED' }], [], waiting), ['BANK_MAINTENANCE_WAIT']);
  assert.deepEqual(uncollectedKinds([], ['trade'], waiting), []);
  assert.deepEqual(uncollectedKinds([], ['document'], waiting), waiting);
  assert.deepEqual(uncollectedKinds([], [], []), []);
  assert.deepEqual([isGroupUncollected(waiting, 'delayed'), isGroupUncollected(waiting, 'failed')], [true, false]);
  assert.equal(kindNames((kind) => !waiting.some((item) => item === kind)), '반환 보류, 문서 PDF 실패');
});

test('확인 중은 trade 가 모으므로 받은 건이 없으면 0건이다', () => {
  assert.ok(!uncollectedKinds([], []).includes('DELAYED'));
});

test('0건일 때의 글은 확인 중의 기준(30분)을 함께 적는다', () => {
  assert.equal(noneText((kind) => kind === 'DELAYED'), '30분 넘게 확인 중인 건이 없어요');
  assert.equal(noneText((kind) => kind === 'RETURN_HELD'), '반환 보류 건이 없어요');
  assert.equal(noneText((kind) => kind !== 'BANK_MAINTENANCE_WAIT'), '30분 넘게 확인 중, 반환 보류, 문서 PDF 실패 건이 없어요');
});

test('멈춘 시각과 지난 시간이 없어도 그 줄은 보이고 맨 위에 둔다', () => {
  for (const none of [null, undefined]) {
    const [first, second] = readIssues([documentIssue, { ...heldIssue, since: none, elapsedSeconds: none }]);
    assert.deepEqual([first.targetId, first.since, first.elapsedSeconds], [heldIssue.targetId, null, null]);
    assert.equal(second.targetId, documentIssue.targetId);
  }
});
