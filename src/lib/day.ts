// 날짜만 보일 때 · 주인: 진성민
import { EMPTY, formatKst } from './format.ts';

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 있는 날짜인지. 2026-02-30 은 아니다 */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** 한국 날짜 2026-11-19 를 2026.11.19 로 */
export function formatDay(day: string): string {
  return isDay(day) ? day.replaceAll('-', '.') : EMPTY;
}

/** ISO-8601 UTC 를 한국 날짜 2026.11.19 로 */
export function formatKstDay(iso: string | null): string {
  const text = formatKst(iso);
  return text === EMPTY ? EMPTY : text.slice(0, 10);
}
