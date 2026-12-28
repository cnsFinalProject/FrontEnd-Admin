import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageErrorView } from './pageError.ts';

const target = { object: '이상 건을', service: '관리자 서비스' };

test('검색칸이 없는 화면은 400 과 404 도 다시 불러오기로 안내한다', () => {
  for (const status of [400, 404, 500]) {
    assert.equal(pageErrorView({ code: 'X', message: '', status }, target).action, 'retry');
    assert.equal(pageErrorView({ code: 'X', message: '', status }, target).title, '이상 건을 불러오지 못했어요');
  }
});

test('권한 없음에는 다시 불러오기가 없다', () => {
  assert.deepEqual(pageErrorView({ code: 'FORBIDDEN', message: '', status: 403 }, target), {
    title: '볼 수 있는 권한이 없어요', lines: ['이 계정으로는 이상 건을 볼 수 없어요.'], note: null, action: null,
  });
});
