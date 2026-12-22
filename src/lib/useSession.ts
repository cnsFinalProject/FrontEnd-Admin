// 로그인 정보 훅 · 주인: 진성민
import { useSyncExternalStore } from 'react';
import { getSession, subscribeSession, type AdminSession } from './session.ts';

/** 저장된 로그인 정보. 로그아웃이나 만료로 비면 null 로 다시 그린다 */
export function useSession(): AdminSession | null {
  return useSyncExternalStore(subscribeSession, getSession, () => null);
}
