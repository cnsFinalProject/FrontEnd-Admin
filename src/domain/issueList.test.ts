import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockIssueList } from '../api/mock/fixtures/issues.ts';
import { uncollectedKinds } from './issue.ts';
import { countOfGroup, countOfKind, isZeroUnknown, readIssueList } from './issueList.ts';

const NOW = Date.parse('2026-12-19T05:32:00Z');
const raw = (scenario = '') => mockIssueList(scenario, NOW);

test('오래된 것부터 보이고, 운영 현황과 같은 건수를 센다(확정 42)', () => {
  const data = raw();
  const view = readIssueList({ ...data, items: [...data.items].reverse() })!;
  assert.deepEqual(view.issues.map((i) => i.targetId), [7018, 5201, 5412, 5388, 5431]);
  assert.deepEqual([view.total, countOfGroup(view, 'delayed'), countOfGroup(view, 'failed')], [5, 3, 2]);
});

test('답하지 않은 서비스의 종류는 0건이 아니라 모름이다', () => {
  const trade = readIssueList(raw('trade'))!;
  assert.deepEqual([countOfKind(trade, 'DELAYED'), countOfKind(trade, 'DOCUMENT_FAILED')], [null, 1]);
  assert.deepEqual([trade.total, countOfGroup(trade, 'delayed'), countOfGroup(trade, 'failed')], [null, null, null]);
  const document = readIssueList(raw('document'))!;
  assert.deepEqual([countOfGroup(document, 'delayed'), countOfGroup(document, 'failed')], [3, null]);
  // 받은 건이 하나도 없어도 「0건」이라고 하지 않는다
  assert.equal(readIssueList(raw('all'))!.total, null);
  assert.equal(readIssueList(raw('empty'))!.total, 0);
});

test('센 건수보다 적게 받거나 모르는 종류가 있으면 전체 건수를 말하지 않는다', () => {
  const data = raw();
  assert.deepEqual([readIssueList({ ...data, totalCount: 7 })!.total, readIssueList({ ...data, totalCount: 7 })!.missing], [null, 2]);
  const view = readIssueList({ ...data, items: [{ ...data.items[0], issueKind: 'NEW_KIND' }, ...data.items.slice(1)] })!;
  assert.deepEqual([view.issues.length, view.total, view.missing], [4, null, 1]);
});

test('명세의 필드가 하나라도 빠지면 null(BAD_RESPONSE)', () => {
  const data = raw();
  for (const key of Object.keys(data)) assert.equal(readIssueList({ ...data, [key]: undefined }), null, key);
  for (const key of Object.keys(data.items[1]).filter((name) => !['since', 'elapsedSeconds'].includes(name))) {
    assert.equal(readIssueList({ ...data, items: [{ ...data.items[1], [key]: undefined }] }), null, key);
  }
  for (const bad of [null, '', []]) assert.equal(readIssueList(bad), null);
});

test('기준 시각이 UTC 시각이 아니면 null, 한 줄의 시각이 틀리면 그 시각만 비우고 맨 위에 둔다', () => {
  const data = raw();
  for (const at of ['2026-02-30T10:00:00Z', '2026-12-19T05:32:00', '2026-12-19T14:32:00+09:00', '곧']) {
    assert.equal(readIssueList({ ...data, asOf: at }), null, at);
    const items = data.items.map((item) => (item.targetId === 5431 ? { ...item, since: at } : item));
    const view = readIssueList({ ...data, items });
    assert.deepEqual(view?.issues.map((i) => i.targetId), [5431, 7018, 5201, 5412, 5388], at);
    assert.deepEqual([view?.issues[0].since, view?.total, view?.missing], [null, 5, 0], at);
  }
});

test('서버가 반환 보류와 문서만 주면 확인 중은 0건이고, 아직 모으지 않는 종류는 따로 알린다', () => {
  for (const scenario of ['held', 'empty']) {
    const view = readIssueList(raw(scenario))!;
    assert.deepEqual(view.uncollected, uncollectedKinds([], []), scenario);
    assert.equal(view.total, scenario === 'held' ? 2 : 0);
    assert.deepEqual([countOfKind(view, 'DELAYED'), view.uncollected.includes('DELAYED')], [0, false], scenario);
  }
  // 서버가 그 종류를 주면 숨기지 않는다
  const full = readIssueList(raw())!;
  assert.deepEqual([full.uncollected, countOfKind(full, 'DELAYED'), countOfKind(full, 'BANK_MAINTENANCE_WAIT')], [[], 2, 1]);
  assert.deepEqual(readIssueList(raw('trade'))!.uncollected, []);
});

test('센 건수가 받은 줄보다 적으면 줄은 보이고 전체 건수는 말하지 않는다', () => {
  const data = raw();
  const view = readIssueList({ ...data, totalCount: 0 })!;
  assert.deepEqual([view.issues.length, view.total, view.missing, view.mismatch], [5, null, 0, true]);
  assert.equal(readIssueList(data)!.mismatch, false);
  assert.equal(readIssueList({ ...data, totalCount: 7 })!.mismatch, false);
});

test('못 읽은 줄이 있거나 건수가 맞지 않으면 받은 줄에 없는 종류를 0건이라고 하지 않는다', () => {
  const data = raw('held');
  const unsure = (totalCount: number) => isZeroUnknown(readIssueList({ ...data, totalCount })!);
  assert.deepEqual([unsure(2), unsure(1), unsure(3)], [false, true, true]);
});
