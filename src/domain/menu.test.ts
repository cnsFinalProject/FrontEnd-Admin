import assert from 'node:assert/strict';
import { test } from 'node:test';
import { figmaUrl, HOME_PATH, MENU, menuForPath } from './menu.ts';

test('메뉴는 피그마 02 왼쪽 메뉴 순서 그대로 6개다(확정 38)', () => {
  assert.deepEqual(
    MENU.map((m) => m.label),
    ['운영 현황', '이상 건', '계약', '거래', '회원', '서비스 상태'],
  );
  assert.deepEqual(MENU.map((m) => m.screen), ['02', '03', '05', '06', '04', '08']);
  assert.deepEqual(MENU.map((m) => m.wbs), ['4.7.3', '4.7.7', '4.7.5', '4.7.6', '4.7.4', '4.7.9']);
  assert.equal(new Set(MENU.map((m) => m.path)).size, 6);
  assert.equal(HOME_PATH, '/overview', '로그인하면 운영 현황으로(F-ADM-01)');
});

test('상세 주소도 그 메뉴로 보고, 비슷한 앞글자는 다른 메뉴로 보지 않는다', () => {
  assert.equal(menuForPath('/contracts/12')?.key, 'contracts');
  assert.equal(menuForPath('/contractsx'), undefined);
  assert.equal(menuForPath('/login'), undefined);
});

test('피그마 주소는 node-id 의 : 를 - 로 바꾼다', () => {
  assert.equal(figmaUrl('2277:844'), 'https://www.figma.com/design/SeKpXnfrEZpwOXxSc1CVlh/NOD?node-id=2277-844');
});
