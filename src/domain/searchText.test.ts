import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_SEARCH_LENGTH, searchTextError } from './searchText.ts';

test('검색어는 50자까지 보내고 51자부터 막는다. 빈 값은 화면마다 다른 글로 막는다', () => {
  assert.equal(MAX_SEARCH_LENGTH, 50);
  assert.equal(searchTextError('a'.repeat(50), '빈 값'), null);
  assert.equal(searchTextError('a'.repeat(51), '빈 값'), '너무 길어요. 50자까지 입력할 수 있어요');
  assert.equal(searchTextError('', '빈 값'), '빈 값');
});

test('저장할 수 있는 가장 긴 아이디, 회원번호, 문서번호, 요청번호는 막지 않는다', () => {
  const longest = ['a'.repeat(50), String(2n ** 63n - 1n), 'L'.repeat(40), 'R'.repeat(36)];
  for (const query of longest) assert.equal(searchTextError(query, '빈 값'), null);
});
