// 관리자 로그인 목업 데이터 · 주인: 진성민
// 1차는 초기 데이터로 넣은 시연 계정으로 로그인한다(F-ADM-01). 아래 계정은 목업 전용 가짜 값이다.
// 목업은 비밀번호 값을 두지 않는다. 아래 세 아이디 중 하나에 비밀번호가 8자 이상이면 로그인되고, 그보다 짧으면 01b 를 보인다.

import type { AdminLoginResponse, Operator, TokenPair } from '../../../types/index.ts';
import { mockFail } from '../index.ts';

/** 목업에서 로그인되는 비밀번호 최소 길이 */
export const MOCK_PASSWORD_MIN = 8;

export const MOCK_OPERATORS: Record<string, Operator> = {
  admin01: { name: '김운영', role: 'ADMIN' },
  risk01: { name: '이관리', role: 'RISK_MANAGER' },
  viewer01: { name: '박조회', role: 'VIEWER' },
};

const ACCESS_MS = 15 * 60 * 1000;
const REFRESH_MS = 8 * 60 * 60 * 1000;

let issued = 0;

/** access 15분, refresh 는 로그인한 때부터 8시간(API-ADM-01) */
export function mockTokens(loginAt: number, now: number = loginAt): TokenPair {
  issued += 1;
  return {
    accessToken: `mock-access-${issued}`,
    accessTokenExpiresAt: new Date(now + ACCESS_MS).toISOString(),
    refreshToken: `mock-refresh-${issued}`,
    refreshTokenExpiresAt: new Date(loginAt + REFRESH_MS).toISOString(),
  };
}

/** API-ADM-01 목업. 없는 아이디와 틀린 비밀번호는 같은 오류(어느 쪽이 틀렸는지 알리지 않음) */
export function mockLogin(loginId: string, password: string, now: number = Date.now()): AdminLoginResponse {
  const id = loginId.trim().toLowerCase();
  // __proto__ 같은 이름이 계정으로 잡히지 않게 직접 적은 아이디만 본다
  const operator = Object.hasOwn(MOCK_OPERATORS, id) ? MOCK_OPERATORS[id] : null;
  if (!operator || password.length < MOCK_PASSWORD_MIN) {
    mockFail('ADMIN_LOGIN_FAILED', '아이디나 비밀번호가 맞지 않아요.', 401);
  }
  return { tokens: mockTokens(now), operator };
}
