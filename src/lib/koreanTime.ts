// 한국 시각과 지난 시간 표시 · 주인: 진성민
import { EMPTY } from './format.ts';

const KST = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function parts(iso: string): Record<string, string> | null {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  return Object.fromEntries(KST.formatToParts(time).map(({ type, value }) => [type, value]));
}

/** 「12월 19일 14:32」 */
export function dayAndTime(iso: string): string {
  const p = parts(iso);
  return p ? `${Number(p.month)}월 ${Number(p.day)}일 ${p.hour}:${p.minute}` : EMPTY;
}

/** 「14:32」 */
export function clock(iso: string): string {
  const p = parts(iso);
  return p ? `${p.hour}:${p.minute}` : EMPTY;
}

/** 한국 시각의 달. 「12월」 */
export function monthName(iso: string): string {
  const p = parts(iso);
  return p ? `${Number(p.month)}월` : EMPTY;
}

/** 기준 시각과 같은 날이면 「11:20부터」, 아니면 「12.18 12:32부터」. 없으면 「—」 */
export function sinceText(since: string | null, asOf: string): string {
  const s = since === null ? null : parts(since);
  const a = parts(asOf);
  if (!s) return EMPTY;
  const time = `${s.hour}:${s.minute}부터`;
  const sameDay = a !== null && s.year === a.year && s.month === a.month && s.day === a.day;
  return sameDay ? time : `${s.month}.${s.day} ${time}`;
}

/** 「26시간」, 「3시간 12분」, 「47분」. 1분이 안 되면 「1분 미만」, 없으면 「—」 */
export function elapsedText(seconds: number | null): string {
  if (seconds === null) return EMPTY;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return '1분 미만';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}
