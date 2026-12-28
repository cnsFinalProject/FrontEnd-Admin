// 서비스 상태 규칙 · 주인: 진성민
// F-ADM-08, 확정 47, 48. 확인하지 못한 것을 정상으로 보이지 않는다: 빠진 서비스와 모르는 상태는 「확인 전」이다.

import type { AdminServicesHealthResponse, ServiceStatus } from '../types/operations.ts';
import type { StatusTone } from '../ui/theme.ts';

/** 순서와 이름은 피그마 02, 08 */
export const SERVICES = [
  { name: 'gateway', label: '관문' },
  { name: 'user', label: '회원' },
  { name: 'contract', label: '계약' },
  { name: 'trade', label: '송금' },
  { name: 'document', label: '문서' },
  { name: 'notification', label: '알림' },
  { name: 'ai', label: '도우미' },
  { name: 'admin', label: '관리자' },
] as const;

export const SERVICE_STATUS: Record<ServiceStatus, { label: string; tone: StatusTone }> = {
  UP: { label: '정상', tone: 'grn' },
  SLOW: { label: '느림', tone: 'yel' },
  DOWN: { label: '응답 없음', tone: 'red' },
  UNKNOWN: { label: '확인 전', tone: 'gry' },
};

export type ServiceView = { name: string; label: string; status: ServiceStatus; responseMs: number | null };

const isTime = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value));

/** 다섯 필드가 모두 있어야 한다. null 은 답이 없을 때의 responseMs 와, 아직 확인하지 않은 서비스의 두 시각만 */
function hasServiceFields(value: unknown): value is AdminServicesHealthResponse['services'][number] {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const time = (at: unknown) => isTime(at) || (v.status === 'UNKNOWN' && at === null);
  return typeof v.name === 'string' && typeof v.status === 'string' && (v.responseMs === null || typeof v.responseMs === 'number') && time(v.checkedAt) && time(v.since);
}

/** 그래프 자리. ready = 끼워 넣을 주소를 받음, down = Grafana 가 답하지 않음, none = 설정이 없음 */
export type GraphView = { state: 'ready' | 'down' | 'none'; linkUrl: string | null };

export type HealthView = {
  services: ServiceView[];
  graph: GraphView;
  /** 가장 최근에 확인한 시각. 하나도 확인하지 못했으면 null */
  checkedAt: string | null;
};

/** http, https 가 아닌 주소는 링크로 쓰지 않는다 */
function webUrl(value: string): string | null {
  return /^https?:\/\//i.test(value) ? value : null;
}

/**
 * 끼워 넣을 주소(embedUrl)에는 15분짜리 토큰이 있다. 이번 화면은 그래프를 끼워 넣지 않으므로 받았는지만 보고 주소는 남기지 않는다.
 * 약속한 모양이 아니면 undefined
 */
function readGraph(value: unknown): GraphView | undefined {
  if (value === null) return { state: 'none', linkUrl: null };
  if (typeof value !== 'object') return undefined;
  const { embedUrl, expiresAt, linkUrl } = value as Record<string, unknown>;
  if (typeof linkUrl !== 'string') return undefined;
  if (embedUrl === null && expiresAt === null) return { state: 'down', linkUrl: webUrl(linkUrl) };
  return typeof embedUrl === 'string' && isTime(expiresAt) ? { state: 'ready', linkUrl: webUrl(linkUrl) } : undefined;
}

/** API-ADM-08 응답을 여덟 곳의 화면 값으로. 약속한 모양이 아니면 null */
export function readHealth(raw: unknown): HealthView | null {
  const { services: list, asOf, grafana } = (raw ?? {}) as Partial<AdminServicesHealthResponse>;
  if (!isTime(asOf) || !Array.isArray(list) || !list.every(hasServiceFields)) return null;
  const graph = readGraph(grafana);
  if (!graph) return null;
  let checkedAt: string | null = null;
  const services = SERVICES.map(({ name, label }): ServiceView => {
    const item = list.find((s) => s.name === name);
    const status = item && Object.hasOwn(SERVICE_STATUS, item.status) ? item.status : 'UNKNOWN';
    const at = item?.checkedAt;
    if (typeof at === 'string' && (checkedAt === null || Date.parse(at) > Date.parse(checkedAt))) checkedAt = at;
    const answered = status === 'UP' || status === 'SLOW';
    return { name, label, status, responseMs: answered ? (item?.responseMs ?? null) : null };
  });
  return { services, graph, checkedAt };
}

/** 마지막으로 받은 지 이만큼 지나도록 새로 받지 못하면 모두 확인 전으로 본다(코드 정의 ServiceStatus 의 90초) */
export const STALE_AFTER_MS = 90_000;

/** 새로 받기에 계속 실패하면 옛 「정상」을 남겨 두지 않는다. failedAt 은 마지막으로 실패한 시각 */
export function settleHealth(view: HealthView, receivedAt: number, failedAt: number | null): HealthView {
  if (failedAt === null || failedAt - receivedAt < STALE_AFTER_MS) return view;
  return { ...view, services: view.services.map((s) => ({ ...s, status: 'UNKNOWN', responseMs: null })) };
}

export type HealthLine = { tone: StatusTone; text: string; names: string };

/** 운영 현황 맨 위 한 줄(02, 02b). 느림과 확인 전 문구는 피그마에 없는 가안 */
export function healthLine(services: readonly ServiceView[]): HealthLine {
  const total = services.length;
  const of = (status: ServiceStatus) => services.filter((s) => s.status === status);
  const bad = (['DOWN', 'SLOW', 'UNKNOWN'] as const).map((status) => ({ status, items: of(status) })).filter(({ items }) => items.length > 0);
  if (bad.length === 0) return { tone: 'grn', text: `서비스 ${total}개 모두 정상`, names: services.map((s) => s.label).join(', ') };
  const { status, items } = bad[0];
  const ending = { DOWN: '답하지 않아요', SLOW: '느려요', UNKNOWN: '아직 확인 전이에요' }[status];
  const names =
    bad.length === 1
      ? items.map((s) => s.label).join(', ')
      : bad.map((group) => `${SERVICE_STATUS[group.status].label} ${group.items.map((s) => s.label).join(', ')}`).join(' / ');
  return { tone: SERVICE_STATUS[status].tone, text: `서비스 ${total}개 중 ${items.length}개가 ${ending}`, names };
}

/** 08 「지금 상태」 옆 요약. 무거운 것부터, 모두 확인 전이면 한 문장 */
export function healthSummary(services: readonly ServiceView[]): { tone: StatusTone; text: string }[] {
  const count = (status: ServiceStatus) => services.filter((s) => s.status === status).length;
  if (count('UP') === services.length) return [{ tone: 'grn', text: '모두 정상' }];
  if (count('UNKNOWN') === services.length) return [{ tone: 'gry', text: '아직 확인하지 못했어요' }];
  return (['DOWN', 'SLOW', 'UNKNOWN'] as const)
    .filter((status) => count(status) > 0)
    .map((status) => ({ tone: SERVICE_STATUS[status].tone, text: `${count(status)}개 ${SERVICE_STATUS[status].label}` }));
}
