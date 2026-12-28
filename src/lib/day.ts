// 날짜만 보일 때 · 주인: 진성민
import { EMPTY, formatKst } from './format.ts';

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 있는 날짜인지. 2026-02-30 은 아니다 */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

// 소수점 아래 초는 자리 수를 정하지 않는다. 명세는 「ISO-8601 UTC(2026-12-09T05:30:00Z)」까지만 적었고, 서버는 0~9자리를 줄 수 있다
const UTC_TIME = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,9})?)?(Z|\+00:00)$/;

/** 서버가 준 시각인지(ISO-8601 UTC). 달력에 없는 날, 시간대가 없거나 UTC 가 아닌 값은 아니다. Date.parse 는 이런 값도 읽어 다른 시각으로 보인다 */
export function isUtcTime(value: unknown): value is string {
  const found = typeof value === 'string' ? UTC_TIME.exec(value) : null;
  return found !== null && isDay(found[1]) && !Number.isNaN(Date.parse(found[0]));
}

/** 한국 날짜 2026-11-19 를 2026.11.19 로 */
export function formatDay(day: string): string {
  return isDay(day) ? day.replaceAll('-', '.') : EMPTY;
}

/** 초까지. 2026.12.19 13:21:40. 한국 시각은 UTC 와 초가 같다 */
export function formatKstSecond(iso: string | null): string {
  const text = formatKst(iso);
  return iso === null || text === EMPTY ? EMPTY : `${text}:${String(new Date(iso).getUTCSeconds()).padStart(2, '0')}`;
}

/** ISO-8601 UTC 를 한국 날짜 2026.11.19 로 */
export function formatKstDay(iso: string | null): string {
  const text = formatKst(iso);
  return text === EMPTY ? EMPTY : text.slice(0, 10);
}
