// 금액 표시 · 주인: 진성민
// 앱(FrontEnd)과 같이 만 원 단위로 읽기 쉽게 보인다. 30만 원, 12만 3,456원, 5,000원
import { EMPTY } from './format.ts';

const comma = (value: number) => value.toLocaleString('ko-KR');

/** 큰 숫자와 작은 단위로 나눈다. 값이 없으면 null */
export function wonParts(amount: number | null): { value: string; unit: string } | null {
  if (amount === null) return null;
  const man = Math.floor(amount / 10_000);
  const rest = amount % 10_000;
  if (man > 0 && rest === 0) return { value: comma(man), unit: '만 원' };
  return { value: man > 0 ? `${comma(man)}만 ${comma(rest)}` : comma(rest), unit: '원' };
}

export function formatWon(amount: number | null): string {
  const parts = wonParts(amount);
  return parts ? parts.value + parts.unit : EMPTY;
}
