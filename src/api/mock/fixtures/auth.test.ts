import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockLogin } from './auth.ts';

const PW = 'any-8-chars';

test('목업 로그인: 없는 아이디와 8자보다 짧은 비밀번호는 같은 오류', () => {
  for (const [id, pw] of [['nobody', PW], ['admin01', 'short'], ['__proto__', PW], ['constructor', PW]]) {
    assert.throws(() => mockLogin(id, pw), { code: 'ADMIN_LOGIN_FAILED', status: 401 });
  }
});

test('목업 로그인: access 15분, refresh 는 로그인한 때부터 8시간, 세 역할 계정', () => {
  const now = Date.parse('2026-12-30T00:00:00Z');
  const result = mockLogin(' Admin01 ', PW, now);
  assert.equal(result.operator.role, 'ADMIN');
  assert.equal(result.tokens.accessTokenExpiresAt, '2026-12-30T00:15:00.000Z');
  assert.equal(result.tokens.refreshTokenExpiresAt, '2026-12-30T08:00:00.000Z');
  assert.equal(mockLogin('risk01', PW).operator.role, 'RISK_MANAGER');
  assert.equal(mockLogin('viewer01', PW).operator.role, 'VIEWER');
});
