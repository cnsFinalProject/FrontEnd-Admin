// 관리자 로그인 정보 저장 · 주인: 진성민
// 확정 8: access, refresh 토큰을 브라우저 sessionStorage 에 둔다. 탭을 닫으면 사라지고 다른 탭과 나누지 않는다.
// 확정 9: refresh 는 로그인한 때부터 8시간. 지나면 서버에 묻지 않고 로그인 화면으로 보낸다.
// 이 파일만 sessionStorage 를 읽고 쓴다(eslint 규칙). 화면은 useSession 훅이나 getSession 으로 읽는다.

import type { Operator, OperatorRole, TokenPair } from '../types/index.ts';
import { OPERATOR_ROLES } from '../types/index.ts';

export type AdminSession = TokenPair & { operator: Operator };

/** 로그인이 끝난 이유. 로그인 화면이 01(없음), 01c(expired) 중 무엇을 보일지 고른다 */
export type SessionEndReason = 'logout' | 'expired';

export const SESSION_KEY = 'baroborrow.admin.session';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

let storageOverride: KeyValueStorage | null = null;
let lastEndReason: SessionEndReason | null = null;
const listeners = new Set<() => void>();

/** 테스트에서 가짜 저장소를 넣을 때만 쓴다 */
export function setSessionStorageForTest(storage: KeyValueStorage | null): void {
  storageOverride = storage;
  cached = undefined;
}

function storage(): KeyValueStorage | null {
  if (storageOverride) return storageOverride;
  return typeof sessionStorage === 'undefined' ? null : sessionStorage;
}

/** 이름이 있고 아는 역할인지. 로그인 응답과 저장된 값을 같은 기준으로 본다 */
export function isOperator(value: unknown): value is Operator {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.name === 'string' && OPERATOR_ROLES.includes(v.role as OperatorRole);
}

function isSession(value: unknown): value is AdminSession {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.accessToken === 'string' &&
    typeof v.refreshToken === 'string' &&
    typeof v.accessTokenExpiresAt === 'string' &&
    typeof v.refreshTokenExpiresAt === 'string' &&
    isOperator(v.operator)
  );
}

// useSyncExternalStore 가 같은 값을 받도록 읽은 결과를 기억한다. undefined = 아직 안 읽음
let cached: AdminSession | null | undefined;

export function getSession(): AdminSession | null {
  if (cached !== undefined) return cached;
  const raw = storage()?.getItem(SESSION_KEY) ?? null;
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  cached = isSession(parsed) ? parsed : null;
  // 모양이 깨졌거나 모르는 역할이면 남겨 두지 않는다
  if (raw !== null && cached === null) storage()?.removeItem(SESSION_KEY);
  return cached;
}

function write(next: AdminSession | null): void {
  const s = storage();
  if (next) s?.setItem(SESSION_KEY, JSON.stringify(next));
  else s?.removeItem(SESSION_KEY);
  cached = next;
  listeners.forEach((listener) => listener());
}

// 로그인할 때마다 1씩 늘린다. 재발급은 같은 로그인이라 그대로다
let loginSeq = 0;

/**
 * 지금 로그인의 번호. 로그인이 없으면 null.
 * 응답을 기다리는 사이 로그아웃하고 다시 로그인했는지 볼 때 기다리기 전과 비교한다. 같은 운영자가 다시 로그인해도 다른 번호다.
 * 새로 고치면 0부터 다시 세지만, 기다리던 요청도 함께 사라져 섞이지 않는다.
 */
export function currentLogin(): number | null {
  return getSession() ? loginSeq : null;
}

/** 로그인 성공(API-ADM-01) 뒤 */
export function startSession(tokens: TokenPair, operator: Operator): void {
  lastEndReason = null;
  loginSeq += 1;
  write({ ...tokens, operator });
}

/** 토큰 재발급(API-ADM-09) 뒤. refresh 도 새것으로 바뀐다(확정 11). 이름과 역할은 그대로 둔다 */
export function replaceTokens(tokens: TokenPair): void {
  const current = getSession();
  if (!current) return;
  write({ ...tokens, operator: current.operator });
}

/** 로그아웃이나 로그인 만료. 저장소에서 토큰을 지운다 */
export function endSession(reason: SessionEndReason): void {
  lastEndReason = reason;
  write(null);
}

/** 로그인이 끝난 이유를 읽기만 한다(로그인 화면 첫 그리기) */
export function peekEndReason(): SessionEndReason | null {
  return lastEndReason;
}

/** 읽고 지운다. 로그인 화면은 그린 뒤 지워서, 새로 고치면 01 로 돌아간다 */
export function takeEndReason(): SessionEndReason | null {
  const reason = lastEndReason;
  lastEndReason = null;
  return reason;
}

/** refresh 기한(로그인한 때부터 8시간)이 지났는지. 시각을 못 읽으면 지난 것으로 본다 */
export function isRefreshExpired(session: AdminSession, now: number = Date.now()): boolean {
  const until = Date.parse(session.refreshTokenExpiresAt);
  return Number.isNaN(until) || until <= now;
}

/** setTimeout 이 받는 가장 긴 시간(약 24.8일). 이보다 길면 바로 실행된다 */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/**
 * refresh 기한이 되면 로그인을 끝내게 예약한다. 이미 지났거나 기한을 못 읽으면 바로 끝낸다.
 * 돌려준 함수를 부르면 예약을 지운다. PC 시계가 많이 늦어 남은 시간이 아주 길게 나와도 바로 끝내지 않는다.
 */
export function endSessionAtExpiry(session: AdminSession): () => void {
  if (isRefreshExpired(session)) {
    endSession('expired');
    return () => {};
  }
  const left = Date.parse(session.refreshTokenExpiresAt) - Date.now();
  const timer = setTimeout(() => endSession('expired'), Math.min(left, MAX_TIMEOUT_MS));
  return () => clearTimeout(timer);
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
