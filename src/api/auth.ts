// 관리자 로그인, 로그아웃 · 주인: 진성민
// API-ADM-01 관리자 로그인, API-ADM-10 관리자 로그아웃. 토큰 재발급(API-ADM-09)은 client.ts 가 401 에서 스스로 부른다.
// 4.7.1 은 목업으로 화면 흐름까지, 실제 API 연결 확인은 4.7.2(관리자 로그인 API 3.8.1 뒤)에서 한다.

import type { AdminLoginResponse } from '../types/index.ts';
import { currentLogin, endSession, startSession } from '../lib/session.ts';
import { request } from './client.ts';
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
  startSession(result.tokens, result.operator);
  return result;
}

/**
 * API-ADM-10. 서버가 실패해도(네트워크 끊김, 이미 끝난 로그인) 이 브라우저의 토큰은 지운다.
 * 저장소를 비우면 main.tsx 의 구독이 조회 캐시도 비운다.
 */
export async function logout(): Promise<void> {
  const login = currentLogin();
  if (login === null) return;
  try {
    if (USE_MOCK) await mockCall(() => undefined, 0);
    // 401 이어도 재발급하지 않는다. 로그아웃 한 번 때문에 refresh 를 바꾸거나 01c 로 가지 않게
    else await request<void>('/admin/auth/logout', { method: 'POST', refreshOn401: false });
  } catch {
    // 서버 쪽 정리는 refresh 기한(8시간)으로 끝난다. 화면은 로그아웃으로 처리한다
  } finally {
    // 응답을 기다리는 사이 이 로그인이 끝나고 다른 계정으로 로그인했으면 그 로그인은 지우지 않는다
    if (currentLogin() === login) endSession('logout');
  }
}
