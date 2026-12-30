import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyInputNotice, EXPIRED_NOTICE, loginErrorNotice } from './loginMessage.ts';

test('ADMIN_LOGIN_FAILED 는 어느 값이 틀렸는지 말하지 않는다(피그마 01b, F-ADM-01)', () => {
  const notice = loginErrorNotice({ code: 'ADMIN_LOGIN_FAILED', message: '서버 문장', status: 401 });
  assert.equal(notice.title, '아이디나 비밀번호가 맞지 않아요');
  assert.equal(notice.tone, 'red');
});

test('요청 제한, 연결 실패, 그 밖의 오류를 나눈다', () => {
  assert.match(loginErrorNotice({ code: 'RATE_LIMITED', message: '', status: 429 }).title, /너무 많이/);
  assert.match(loginErrorNotice({ code: 'NETWORK_ERROR', message: '', status: 0 }).title, /연결하지 못했어요/);
  assert.equal(loginErrorNotice({ code: 'HTTP_500', message: '', status: 500 }).title, '로그인하지 못했어요');
});

test('서버가 답하지 않은 것(503)과 형식 오류(400)는 비밀번호가 틀렸다고 하지 않는다', () => {
  const down = loginErrorNotice({ code: 'UPSTREAM_UNAVAILABLE', message: '', status: 503 });
  assert.match(down.title, /답하지 않아요/);
  assert.equal(down.field, undefined);
  const bad = loginErrorNotice({ code: 'VALIDATION_FAILED', message: '', status: 400 });
  assert.match(bad.title, /확인해 주세요/);
  assert.equal(bad.detail, undefined, '다시 해도 같으므로 잠시 뒤라고 하지 않는다');
});

test('빈 칸은 보내기 전에 막고, 만료 안내는 01c 문구다', () => {
  assert.equal(emptyInputNotice(' ', 'x')?.field, 'loginId');
  assert.equal(emptyInputNotice('a', '')?.field, 'password');
  assert.equal(emptyInputNotice('a', 'b'), null);
  assert.equal(EXPIRED_NOTICE.title, '로그인 시간이 끝났어요');
  assert.equal(EXPIRED_NOTICE.tone, 'yellow');
});
