// 화면 표시 형식 · 주인: 진성민

/** 값이 없을 때 */
export const EMPTY = '—';

/** 서버가 가린 값을 그대로. 지워진 값은 null 로도 빈 글로도 올 수 있어 둘 다 「—」 */
export function orEmpty(value: string | null): string {
  return value || EMPTY;
}

const KST = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** ISO-8601 UTC 를 한국 시각 「2026.10.02 09:15」로. 값이 없거나 못 읽으면 「—」 */
export function formatKst(iso: string | null): string {
  const time = iso === null ? NaN : Date.parse(iso);
  if (Number.isNaN(time)) return EMPTY;
  const part = Object.fromEntries(KST.formatToParts(time).map(({ type, value }) => [type, value]));
  return `${part.year}.${part.month}.${part.day} ${part.hour}:${part.minute}`;
}
