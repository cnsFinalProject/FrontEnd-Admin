import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockServicesHealth } from '../api/mock/fixtures/services.ts';
import { healthLine, healthStrip, healthSummary, readHealth, asUnknown, isStaleAt, STALE_AFTER_MS } from './service.ts';

const NOW = Date.parse('2026-12-19T05:32:00Z');
const view = (scenario = '') => readHealth(mockServicesHealth(scenario, NOW))!;

test('gateway 부터 admin 까지 여덟 곳(확정 47)', () => {
  assert.deepEqual(view().services.map((s) => s.name), ['gateway', 'user', 'contract', 'trade', 'document', 'notification', 'ai', 'admin']);
});

test('응답에서 빠진 서비스와 모르는 상태는 정상이 아니라 확인 전이다', () => {
  const raw = mockServicesHealth('', NOW);
  const services = raw.services.filter((s) => s.name !== 'ai').map((s) => (s.name === 'user' ? { ...s, status: 'OK' } : s));
  const read = readHealth({ ...raw, services })!;
  assert.deepEqual(read.services.filter((s) => s.status === 'UNKNOWN').map((s) => s.name), ['user', 'ai']);
  assert.equal(healthLine(read.services).tone, 'gry');
});

test('응답 없음과 확인 전에는 응답 시간을 보이지 않는다', () => {
  const raw = mockServicesHealth('mixed', NOW);
  const read = readHealth({ ...raw, services: raw.services.map((s) => ({ ...s, responseMs: 50 })) })!;
  assert.equal(read.services.find((s) => s.name === 'ai')?.responseMs, null);
});

test('한 줄 요약: 응답 없음, 느림, 확인 전 순서로 무거운 것을 말한다', () => {
  assert.deepEqual(healthLine(view().services), { tone: 'grn', text: '서비스 8개 모두 정상', names: '관문, 회원, 계약, 송금, 문서, 알림, 도우미, 관리자' });
  assert.deepEqual(healthLine(view('user').services), { tone: 'red', text: '서비스 8개 중 1개가 답하지 않아요', names: '회원' });
  assert.equal(healthLine(view('mixed').services).names, '응답 없음 도우미 / 느림 문서');
  assert.equal(healthLine(view('late').services).tone, 'yel');
  assert.equal(healthLine(view('unknown').services).text, '서비스 8개 중 8개가 아직 확인 전이에요');
});

test('받은 지 90초가 지나면 실패가 없어도 옛 정상을 확인 전으로 바꾼다', () => {
  assert.equal(isStaleAt(NOW, NOW + STALE_AFTER_MS - 1), false);
  assert.equal(isStaleAt(NOW, NOW + STALE_AFTER_MS), true);
  const old = asUnknown(view());
  assert.ok(old.services.every((s) => s.status === 'UNKNOWN' && s.responseMs === null));
  assert.equal(old.checkedAt, view().checkedAt);
});

test('08 요약은 무거운 것부터 말한다', () => {
  const text = (scenario: string) => healthSummary(view(scenario).services).map((part) => part.text).join(', ');
  assert.deepEqual(['', 'mixed', 'unknown'].map(text), ['모두 정상', '1개 응답 없음, 1개 느림', '아직 확인하지 못했어요']);
});

test('그래프 자리: 받음, Grafana 무응답, 설정 없음을 나누고 토큰이 든 주소는 남기지 않는다', () => {
  const linkUrl = 'https://grafana.example.com/d/baroborrow';
  assert.deepEqual(view().graph, { state: 'ready', linkUrl });
  assert.deepEqual(view('nografana').graph, { state: 'down', linkUrl });
  assert.deepEqual(view('nolink').graph, { state: 'none', linkUrl: null });
  assert.ok(!JSON.stringify(view()).includes('/embed/'));
});

test('grafana 가 빠지거나 모양이 다르면 null, 웹 주소가 아니면 링크를 만들지 않는다', () => {
  const raw = mockServicesHealth('', NOW);
  for (const grafana of [undefined, 'x', {}, { ...raw.grafana, linkUrl: undefined }, { ...raw.grafana, expiresAt: null }]) {
    assert.equal(readHealth({ ...raw, grafana }), null);
  }
  assert.equal(readHealth({ ...raw, grafana: { ...raw.grafana, linkUrl: 'javascript:alert(1)' } })?.graph.linkUrl, null);
});

test('확인한 시각이 하나도 없으면 null, 약속한 모양이 아니면 null', () => {
  assert.equal(view('unknown').checkedAt, null);
  assert.equal(view().checkedAt, '2026-12-19T05:32:00.000Z');
  const raw = mockServicesHealth('', NOW);
  const broken = Object.keys(raw.services[0]).map((key) => ({ ...raw, services: [{ ...raw.services[0], [key]: undefined }, ...raw.services.slice(1)] }));
  for (const bad of [...broken, { ...raw, asOf: undefined }]) assert.equal(readHealth(bad), null);
  for (const bad of [null, undefined, '', {}, { services: 'x' }]) assert.equal(readHealth(bad), null);
});

const WRONG_TIMES = ['2026-02-30T10:00:00Z', '2026-12-19T05:32:00', '2026-12-19T14:32:00+09:00', '곧'];

test('확인한 시각을 읽지 못한 서비스만 확인 전이고 나머지는 그대로다', () => {
  const raw = mockServicesHealth('', NOW);
  for (const checkedAt of WRONG_TIMES) {
    const read = readHealth({ ...raw, services: raw.services.map((s) => (s.name === 'user' ? { ...s, checkedAt } : s)) });
    assert.deepEqual(read?.services.filter((s) => s.status !== 'UP'), [{ name: 'user', label: '회원', status: 'UNKNOWN', responseMs: null }], checkedAt);
    assert.equal(read?.checkedAt, view().checkedAt, checkedAt);
  }
});

test('화면에 쓰지 않는 since 와 그래프 기한이 틀려도 서비스 상태는 보인다', () => {
  const raw = mockServicesHealth('', NOW);
  for (const at of WRONG_TIMES) {
    assert.deepEqual(readHealth({ ...raw, services: raw.services.map((s) => ({ ...s, since: at })) })?.services, view().services, at);
    const read = readHealth({ ...raw, grafana: { ...raw.grafana!, expiresAt: at } });
    assert.deepEqual([read?.graph.state, read?.services], ['down', view().services], at);
  }
});

test('응답의 기준 시각이 UTC 시각이 아니면 null', () => {
  for (const asOf of WRONG_TIMES) assert.equal(readHealth({ ...mockServicesHealth('', NOW), asOf }), null, asOf);
});

test('운영 현황 한 줄: 권한이 없어지면 앞서 받은 정상을 보이지 않고, 다른 실패는 앞의 상태를 둔다', () => {
  const { services } = view();
  assert.equal(healthStrip(services, null)?.tone, 'grn');
  assert.equal(healthStrip(services, { status: 503 })?.tone, 'grn');
  assert.deepEqual([healthStrip(services, { status: 403 })?.tone, healthStrip(services, { status: 403 })?.text.includes('권한')], ['gry', true]);
  assert.equal(healthStrip(undefined, { status: 503 })?.tone, 'gry');
  assert.equal(healthStrip(undefined, null), null);
});
