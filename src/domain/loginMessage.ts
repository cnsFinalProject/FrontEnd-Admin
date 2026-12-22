// 로그인 실패 안내 · 주인: 진성민
// 피그마 01b 「아이디나 비밀번호가 맞지 않아요」, 01c 「로그인 시간이 끝났어요 / 다시 로그인해 주세요」.
// 오류 코드는 API 명세 초안 v0.6.54 「오류 코드」 탭(ADMIN_LOGIN_FAILED 401, RATE_LIMITED 429).

import type { ApiError } from '../types/index.ts';

export type LoginNotice = {
  /** red = 01b 빨강 칸, yellow = 01c 노랑 칸 */
  tone: 'red' | 'yellow';
  title: string;
  detail?: string;
  /** 빨강 테두리를 칠할 입력칸 */
  field?: 'loginId' | 'password';
};

export const EXPIRED_NOTICE: LoginNotice = {
  tone: 'yellow',
  title: '로그인 시간이 끝났어요',
  detail: '다시 로그인해 주세요',
};

export function emptyInputNotice(loginId: string, password: string): LoginNotice | null {
  if (!loginId.trim()) return { tone: 'red', title: '아이디를 입력해 주세요', field: 'loginId' };
  if (!password) return { tone: 'red', title: '비밀번호를 입력해 주세요', field: 'password' };
  return null;
}

export function loginErrorNotice(error: ApiError): LoginNotice {
  switch (error.code) {
    case 'ADMIN_LOGIN_FAILED':
      // 어느 값이 틀렸는지 알리지 않는다(F-ADM-01). 피그마 01b 는 비밀번호 칸을 빨갛게 칠한다
      return { tone: 'red', title: '아이디나 비밀번호가 맞지 않아요', field: 'password' };
    case 'RATE_LIMITED':
      return { tone: 'red', title: '로그인을 너무 많이 시도했어요', detail: '1분 뒤 다시 해 주세요' };
    case 'NETWORK_ERROR':
    case 'TIMEOUT':
      return { tone: 'red', title: '서버에 연결하지 못했어요', detail: '잠시 뒤 다시 해 주세요' };
    default:
      return { tone: 'red', title: '로그인하지 못했어요', detail: '잠시 뒤 다시 해 주세요' };
  }
}
