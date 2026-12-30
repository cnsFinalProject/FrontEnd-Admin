import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookupErrorView } from './lookupError.ts';

const target = { object: '회원을', service: '회원 서비스' };
const view = (code: string, status: number) => lookupErrorView({ code, message: '서버 문장', status }, target);

test('기록 저장 실패(07b)와 회원 서비스 무응답(07)은 같은 503 이어도 다르게 안내한다', () => {
  assert.equal(view('AUDIT_LOG_FAILED', 503).title, '조회 기록을 남기지 못했어요');
  const upstream = view('UPSTREAM_UNAVAILABLE', 503);
  assert.equal(upstream.title, '회원을 불러오지 못했어요');
  assert.equal(upstream.lines[0], '회원 서비스가 답하지 않아요.');
  assert.equal(upstream.note, '결과가 0건인 것과는 달라요');
});

test('권한 없음은 다시 불러오기를 주지 않고, 없는 회원은 검색으로 돌려보낸다', () => {
  assert.equal(view('FORBIDDEN', 403).action, null);
  assert.equal(view('MEMBER_NOT_FOUND', 404).action, 'search');
  assert.equal(view('VALIDATION_FAILED', 400).action, 'search');
});

test('너무 긴 검색어를 gateway 가 막은 414 는 400 처럼 입력을 확인하게 하고, 다시 불러오기를 주지 않는다', () => {
  // 본문이 JSON 이 아니어서 code 는 HTTP_414 다
  const tooLong = view('HTTP_414', 414);
  assert.deepEqual(tooLong, view('VALIDATION_FAILED', 400));
  assert.equal(tooLong.action, 'search');
});

test('연결 실패와 모르는 오류는 다시 불러올 수 있다', () => {
  assert.equal(view('TIMEOUT', 0).lines[0], '서버에 연결하지 못했어요.');
  assert.equal(view('HTTP_500', 500).action, 'retry');
});

test('아직 없는 API(404 NOT_FOUND)를 없는 회원으로 말하지 않고, 재발급이 막힌 429 는 1분 뒤로 안내한다', () => {
  const missing = view('NOT_FOUND', 404);
  assert.equal(missing.title, '회원을 불러오지 못했어요');
  assert.equal(missing.action, 'retry');
  // 앞단이 JSON 이 아닌 404 를 준 것(HTTP_404)이나 모르는 코드도 없는 회원이 아니다
  assert.equal(view('HTTP_404', 404).title, '회원을 불러오지 못했어요');
  for (const code of ['MEMBER_NOT_FOUND', 'CONTRACT_NOT_FOUND', 'TRANSFER_NOT_FOUND']) assert.equal(view(code, 404).title, '회원을 찾지 못했어요');
  const limited = view('RATE_LIMITED', 429);
  assert.match(limited.lines.join(' '), /1분 뒤/);
  assert.equal(limited.action, 'retry');
});
