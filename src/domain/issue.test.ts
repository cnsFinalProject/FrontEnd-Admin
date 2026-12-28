import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockIssues } from '../api/mock/fixtures/issues.ts';
import { ISSUE_KINDS, hasIssueFields, isKnownIssue, issueNumber, issueSubject } from './issue.ts';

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
  for (const key of Object.keys(heldIssue)) assert.equal(hasIssueFields({ ...heldIssue, [key]: undefined }), false, key);
  for (const over of [{ type: 'DOCUMENT' }, { targetId: null }, { requestNo: null }, { reason: null }, { since: null }, { elapsedSeconds: -1 }]) {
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
