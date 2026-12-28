import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockDashboard } from '../api/mock/fixtures/dashboard.ts';
import { ACTIVE_STATUSES, readDashboard } from './dashboard.ts';
import { uncollectedKinds } from './issue.ts';

const NOW = Date.parse('2026-12-19T05:32:00Z');
const raw = (scenario = '') => mockDashboard(scenario, NOW);

test('진행 중 계약은 다섯 상태의 합과 같다(확정 62, 64)', () => {
  assert.deepEqual(ACTIVE_STATUSES.map((s) => s.label), ['협상 중', '서명 대기', '송금 대기', '보내는 중', '상환 중']);
  const view = readDashboard(raw());
  assert.equal(view?.active, 118);
  assert.equal(view?.distribution?.reduce((sum, item) => sum + item.count, 0), 118);
});

test('끝난 상태가 섞여 와도 다섯 상태만 센다', () => {
  const data = raw();
  const view = readDashboard({ ...data, statusDistribution: [...data.statusDistribution!, { status: 'COMPLETED', count: 40 }] });
  assert.equal(view?.distribution?.length, 5);
  assert.equal(view?.active, 118);
});

test('빠진 상태를 0건으로 채우지 않고, 합계가 다르면 둘 다 못 불러옴이다', () => {
  const data = raw();
  assert.equal(readDashboard({ ...data, statusDistribution: data.statusDistribution!.slice(1) })?.distribution, null);
  const wrong = readDashboard({ ...data, activeContracts: 119 });
  assert.equal(wrong?.active, null);
  assert.equal(wrong?.distribution, null);
  assert.equal(wrong?.concluded, 34);
});

test('0건과 못 불러옴을 섞지 않는다', () => {
  const zero = readDashboard(raw('empty'));
  assert.deepEqual([zero?.members, zero?.active, zero?.issueCounts?.total], [0, 0, 0]);
  const none = readDashboard(raw('all'));
  assert.deepEqual([none?.members, none?.active, none?.concluded, none?.issueCounts, none?.issues], [null, null, null, null, null]);
});

test('답하지 않은 서비스의 값은 숫자가 와도 쓰지 않는다', () => {
  assert.equal(readDashboard({ ...raw(), members: 0, unavailable: ['user'] })?.members, null);
});

test('송금이나 문서 하나만 빠져도 이상 건 합계를 말하지 않고, 받은 건은 보인다', () => {
  const trade = readDashboard(raw('trade'));
  assert.equal(trade?.issueCounts, null);
  assert.deepEqual(trade?.issueSourcesDown, ['trade']);
  assert.deepEqual(trade?.issues?.map((i) => i.issueKind), ['DOCUMENT_FAILED']);
  const document = readDashboard(raw('document'));
  assert.equal(document?.issueCounts, null);
  assert.equal(document?.issues?.length, 4);
});

test('지연과 실패의 합이 전체와 다르면 건수를 보이지 않는다', () => {
  assert.deepEqual(readDashboard(raw())?.issueCounts, { total: 5, delayed: 3, failed: 2 });
  assert.equal(readDashboard({ ...raw(), issueTotalCount: 6 })?.issueCounts, null);
});

test('이상 건은 오래된 것부터', () => {
  const data = raw();
  const view = readDashboard({ ...data, issues: [...data.issues!].reverse() });
  assert.deepEqual(view?.issues?.map((i) => i.targetId), [7018, 5201, 5412, 5388, 5431]);
});

test('명세의 필드가 하나라도 빠지면 일부 실패가 아니라 null(BAD_RESPONSE)', () => {
  for (const key of Object.keys(raw())) assert.equal(readDashboard({ ...raw(), [key]: undefined }), null, key);
  assert.equal(readDashboard({ ...raw(), issueSummary: { failed: 2 } }), null);
  const [first, ...rest] = raw().issues!;
  for (const key of Object.keys(first).filter((name) => !['since', 'elapsedSeconds'].includes(name))) assert.equal(readDashboard({ ...raw(), issues: [{ ...first, [key]: undefined }, ...rest] }), null, key);
});

test('필드는 있고 값만 null 이면 그 칸만 못 불러옴이다', () => {
  const view = readDashboard({ ...raw(), members: null, statusDistribution: null, issues: null });
  assert.deepEqual([view?.members, view?.distribution, view?.issues, view?.active], [null, null, null, 118]);
});

test('모르는 종류의 이상 건은 빼고, 합계를 말하지 않는다', () => {
  const data = raw();
  const view = readDashboard({ ...data, issues: [{ ...data.issues![0], issueKind: 'NEW_KIND' }, ...data.issues!.slice(1)] });
  assert.equal(view?.issues?.length, 4);
  assert.equal(view?.issueCounts, null);
});

test('약속한 모양이 아니면 null', () => {
  for (const bad of [null, '', {}, { ...raw(), asOf: 'x' }, { ...raw(), unavailable: undefined }]) assert.equal(readDashboard(bad), null);
});

test('기준 시각이 UTC 시각이 아니면 null, 이상 건 한 줄의 시각이 틀리면 나머지는 그대로다', () => {
  for (const at of ['2026-02-30T10:00:00Z', '2026-12-19T05:32:00', '2026-12-19T14:32:00+09:00', '곧']) {
    assert.equal(readDashboard({ ...raw(), asOf: at }), null, at);
    const [first, ...rest] = raw().issues!;
    const view = readDashboard({ ...raw(), issues: [...rest, { ...first, since: at }] });
    assert.deepEqual([view?.issues?.length, view?.issues?.[0].targetId, view?.issues?.[0].since], [5, first.targetId, null], at);
    assert.deepEqual([view?.members, view?.issueCounts], [readDashboard(raw())?.members, { total: 5, delayed: 3, failed: 2 }], at);
  }
});

test('아직 모으지 않는 종류를 이상 건의 합계와 함께 알려 준다', () => {
  const held = readDashboard(raw('held'));
  assert.deepEqual([held?.issueCounts, held?.issueUncollected], [{ total: 2, delayed: 0, failed: 2 }, uncollectedKinds([], [])]);
  assert.deepEqual(readDashboard(raw())?.issueUncollected, []);
  // 목록에 없어도 서버가 지연으로 센 건이 있으면 모으지 않는다고 하지 않는다
  const more = { ...raw('held'), issueSummary: { delayed: 1, failed: 2 }, issueTotalCount: 3 };
  assert.deepEqual([readDashboard(more)?.issueCounts?.delayed, readDashboard(more)?.issueUncollected], [1, []]);
});

test('이상 건의 건수와 목록이 맞지 않으면 건수를 말하지 않고 받은 건은 보인다', () => {
  const data = raw();
  const wrong = [
    { issueSummary: { delayed: 0, failed: 0 }, issueTotalCount: 0 },
    { issueSummary: { delayed: 0, failed: 5 } },
    { issueSummary: { delayed: 4, failed: 1 } },
  ];
  for (const over of wrong) {
    const view = readDashboard({ ...data, ...over });
    assert.deepEqual([view?.issueCounts, view?.issues?.length], [null, 5], JSON.stringify(over));
  }
  assert.equal(readDashboard({ ...data, issues: [] })?.issueCounts, null);
  // 목록은 일부만 올 수 있다
  assert.deepEqual(readDashboard({ ...data, issues: data.issues!.slice(0, 2) })?.issueCounts, { total: 5, delayed: 3, failed: 2 });
});
