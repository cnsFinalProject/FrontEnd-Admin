import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockGetMember, mockMembers, mockSearchMembers } from './members.ts';

const ids = (q: string) => mockSearchMembers(q).items.map((m) => m.userId);

test('목업 검색: 정확히 맞을 때만, 아이디는 대소문자 없이, 앞뒤 빈칸은 지우고', () => {
  assert.deepEqual(ids(' DoyunPark01 '), [20412]);
  assert.deepEqual(ids('20412'), [20412]);
  assert.deepEqual(ids('2041'), []);
  assert.deepEqual(ids('doyun'), []);
  assert.deepEqual(ids('__proto__'), []);
  assert.throws(() => mockSearchMembers('  '), { code: 'VALIDATION_FAILED', status: 400 });
});

test('목업 응답에는 가리지 않은 아이디가 없고, 검색 결과에는 상세 값이 없다', () => {
  for (const { loginId, member } of mockMembers()) {
    if (loginId) assert.equal(JSON.stringify(member).includes(loginId), false);
    if (loginId) assert.equal(member.loginIdMasked, loginId.slice(0, 2) + '*'.repeat(loginId.length - 2));
    if (member.phoneMasked) assert.match(member.phoneMasked, /^010-\*{4}-\d{4}$/);
    if (member.nameMasked) assert.match(member.nameMasked, /\*/);
  }
  assert.equal('pinLocked' in mockSearchMembers('20412').items[0], false);
});

test('목업 상세: 상태마다 user 서비스가 주는 값과 같다(INT-USR-06, user-service #66)', () => {
  for (const { member } of mockMembers()) {
    const expired = member.status === 'EXPIRED';
    for (const masked of [member.loginIdMasked, member.nameMasked, member.phoneMasked]) assert.equal(masked === null, expired);
    assert.equal(member.identityVerified, !expired);
    assert.equal(member.primaryAccountSet, !expired && member.status !== 'PENDING');
    if (member.pinLocked) assert.equal(member.status, 'ACTIVE');
    if (member.signupStep !== null) assert.equal(member.signupStep, 'ACCOUNT');
  }
});

test('목업 상세: 가입 대기일 때만 단계와 기한이 있고, 없는 회원은 404', () => {
  for (const { member } of mockMembers()) {
    assert.equal(member.signupStep !== null, member.status === 'PENDING');
    assert.equal(member.pendingExpiresAt !== null, member.status === 'PENDING');
  }
  assert.throws(() => mockGetMember(1), { code: 'MEMBER_NOT_FOUND', status: 404 });
});
