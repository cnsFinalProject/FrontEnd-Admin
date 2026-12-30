// 관리자 로그인, 로그아웃 · 주인: 진성민
// API-ADM-01 관리자 로그인, API-ADM-10 관리자 로그아웃. 토큰 재발급(API-ADM-09)은 client.ts 가 401 에서 스스로 부른다.
// 실제 admin-service(3.8.1)와 gateway 로 확인함(4.7.2).

import type { AdminLoginResponse } from '../types/index.ts';
import { currentLogin, endSession, getSession, isOperator, startSession } from '../lib/session.ts';
import { apiError, closeServerLogin, isTokenPair, request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

/** API-ADM-01. 성공하면 토큰과 이름, 역할을 저장한다 */
export async function login(loginId: string, password: string): Promise<AdminLoginResponse> {
  // 목업은 USE_MOCK 일 때만 불러온다. 실제 API 빌드(VITE_USE_MOCK 이 1 이 아님)는 vite.config.ts 가 목업 fixtures 를 빈 모듈로 바꾼다
  const result = USE_MOCK
    ? await import('./mock/fixtures/auth.ts').then(({ mockLogin }) => mockCall(() => mockLogin(loginId, password)))
    : await request<AdminLoginResponse>('/admin/auth/login', {
        method: 'POST',
        body: { loginId: loginId.trim(), password },
        auth: false,
      });
  // 200 이어도 토큰이나 역할이 약속한 모양이 아니면 저장하지 않는다. 저장하면 새로 고칠 때 로그인이 사라진다
  if (!isTokenPair(result?.tokens) || !isOperator(result.operator)) throw apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', 200);
  startSession(result.tokens, result.operator);
  return result;
}

/**
 * API-ADM-10. 누르는 즉시 이 브라우저의 토큰을 지운다. 서버의 답을 기다리면 그동안 회원 상세 같은 화면이 그대로 보인다.
 * 저장소를 비우면 main.tsx 의 구독이 조회 캐시도 비운다.
 * 서버의 로그인은 들고 있던 토큰으로 뒤에서 끝낸다(closeServerLogin). 돌려주는 Promise 는 그 일이 끝난 때이고 실패해도 던지지 않는다.
 * 화면은 기다리지 않는다. 그 사이 다른 계정으로 로그인해도 새 로그인은 건드리지 않는다
 */
export async function logout(): Promise<void> {
  const session = getSession();
  const login = currentLogin();
  if (!session || login === null) return;
  endSession('logout');
  if (USE_MOCK) return;
  try {
    await closeServerLogin(session, login);
  } catch {
    // 서버가 답하지 않으면 서버의 로그인은 refresh 기한(로그인한 때부터 8시간)에 끝난다
  }
}
