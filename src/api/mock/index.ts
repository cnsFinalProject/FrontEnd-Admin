// 목업 틀 · 주인: 진성민
// 앱(FrontEnd src/api/mock/index.ts)과 같은 모양이다. 모든 목업 함수는 mockCall 로 감싼다. 300ms 지연.

import { apiError } from '../client.ts';

/** 불러오는 중 화면 확인용 지연. 팀 공통 300ms */
export const MOCK_DELAY_MS = 300;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * 목업 응답을 만든다. 돌려주는 값은 깊은 복사본이라 화면에서 고쳐도 원본 fixture 는 그대로다.
 * 돌려줄 값이 없는 요청(로그아웃)은 undefined 를 그대로 준다.
 */
export async function mockCall<T>(resolve: () => T, delayMs: number = MOCK_DELAY_MS): Promise<T> {
  await wait(delayMs);
  const value = resolve();
  return (value === undefined ? value : structuredClone(value)) as T;
}

/** resolve 안에서 실패 응답을 흉내 낼 때 */
export function mockFail(code: string, message: string, status = 400): never {
  throw apiError(code, message, status);
}
