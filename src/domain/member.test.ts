import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AdminMember, MemberStatus, SignupStep } from '../types/index.ts';
import { finishedSteps, memberStatus, memberSummary, timeLeft } from './member.ts';

const NOW = Date.parse('2026-12-19T05:32:00Z');

function member(over: Partial<AdminMember> = {}): AdminMember {
  return {
    userId: 1, loginIdMasked: 'abc****', nameMasked: '박*윤', phoneMasked: '010-****-0000', status: 'ACTIVE',
    identityVerified: true, primaryAccountSet: true, createdAt: '2026-10-02T00:15:00Z',
    pinLocked: false, signupStep: null, pendingExpiresAt: null, ...over,
  };
}

test('가입 대기와 이용 중을 합치지 않고, 모르는 상태는 받은 값을 그대로 보인다', () => {
  assert.deepEqual(memberStatus('ACTIVE'), { label: '이용 중', tone: 'grn' });
  assert.deepEqual(memberStatus('PENDING'), { label: '가입 대기', tone: 'blue' });
  assert.deepEqual(memberStatus('NEW_ONE' as MemberStatus), { label: 'NEW_ONE', tone: 'gry' });
});

test('가입 대기는 멈춘 단계 앞까지만 끝났다고 보인다(04c)', () => {
  const pending = member({ status: 'PENDING', signupStep: 'ACCOUNT', primaryAccountSet: false, pendingExpiresAt: '2026-12-24T07:40:00Z' });
  assert.equal(finishedSteps(pending), 3);
  assert.deepEqual(memberSummary(pending, NOW), { strong: '주계좌를 아직 등록하지 않았어요.', rest: '5일 안에 마쳐야 해요' });
});

test('서버가 단계를 알려 주지 않으면 끝났다고 짐작하지 않는다', () => {
  assert.equal(finishedSteps(member({ status: 'PENDING' })), null);
  assert.equal(finishedSteps(member({ status: 'PENDING', signupStep: 'WHAT' as SignupStep })), null);
  assert.equal(finishedSteps(member({ status: 'WITHDRAWN' })), null);
  assert.equal(finishedSteps(member()), 5);
});

test('PIN 잠김은 이용 중 회원에게만 말한다', () => {
  assert.equal(memberSummary(member({ pinLocked: true }), NOW).strong, 'PIN이 잠겨');
  assert.equal(memberSummary(member(), NOW).rest, '이용 중인 회원이에요');
  assert.equal(memberSummary(member({ status: 'SUSPENDED', pinLocked: true }), NOW).rest, '정지된 회원이에요');
});

test('남은 시간은 일, 시간, 분으로 줄고 지났으면 null', () => {
  const at = (ms: number) => timeLeft(new Date(NOW + ms).toISOString(), NOW);
  assert.deepEqual(at(24 * 3_600_000), { value: '1', unit: '일' });
  assert.deepEqual(at(24 * 3_600_000 - 1), { value: '23', unit: '시간' });
  assert.deepEqual(at(59 * 60_000 + 1), { value: '60', unit: '분' });
  assert.deepEqual(at(1), { value: '1', unit: '분' });
  assert.equal(at(0), null);
  assert.equal(timeLeft(null, NOW), null);
});
