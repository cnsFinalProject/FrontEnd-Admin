// API 호출 공통 층 · 주인: 진성민
// 화면은 이 파일을 직접 부르지 않고 src/api/<도메인>.ts 함수만 부른다.
// 기준: API 명세 초안 v0.6.54 「개요·공통 규칙」(주소, 인증, 실패 응답), API-ADM-09(토큰 재발급).
//
// 관리자 토큰 처리(확정 8~11):
// - 요청마다 Authorization: Bearer <accessToken>. gateway CORS 가 Authorization, Content-Type 만 허용하므로 다른 헤더는 붙이지 않는다
// - 401 이면 refresh 로 한 번만 새 토큰을 받고 같은 요청을 한 번 다시 보낸다
// - 동시에 여러 요청이 401 이어도 재발급은 한 번만(refresh 는 쓰면 바뀌므로 두 번 쓰면 로그인이 끝난다, 확정 11)
// - 재발급이 401 이거나 다시 보낸 요청도 401 이면 저장소를 비우고 로그인 화면으로(01c 로그인 시간이 끝났어요)
// - 기다리는 사이 로그인이 바뀌었으면(currentLogin) 옛 요청은 다시 보내지 않고 SESSION_ENDED. 새 로그인은 건드리지 않는다

import type { AdminRefreshResponse, ApiError, TokenPair } from '../types/index.ts';
import { currentLogin, endSession, getSession, isRefreshExpired, replaceTokens, type AdminSession } from '../lib/session.ts';

/** 모든 API 는 gateway 의 /api/v1 아래에 있다(공통 규칙 「주소」). 함수에는 명세의 Path 만 넘긴다 */
export const API_PREFIX = '/api/v1';

export const DEFAULT_TIMEOUT_MS = 10_000;

/** API-ADM-09 */
export const REFRESH_PATH = '/admin/auth/token/refresh';

let baseUrl = '';

/** main.tsx 가 시작할 때 config 의 API_BASE_URL 을 넣는다. 테스트도 이 함수로 넣는다 */
export function setApiBaseUrl(url: string): void {
  baseUrl = url.replace(/\/+$/, '');
}

export function apiError(code: string, message: string, status = 0): ApiError {
  return { code, message, status };
}

export function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ApiError).code === 'string' &&
    typeof (value as ApiError).message === 'string' &&
    typeof (value as ApiError).status === 'number'
  );
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
  /** 로그인 전 API(로그인, 토큰 재발급)는 false */
  auth?: boolean;
  /** false 면 401 에서 재발급하지 않고 바로 던진다(로그아웃: 로그아웃 한 번 때문에 refresh 를 바꾸지 않는다) */
  refreshOn401?: boolean;
  /** 명세가 정한 성공 상태 하나. 다른 2xx 는 BAD_RESPONSE 로 던진다. 없으면 2xx 를 모두 성공으로 본다 */
  okStatus?: number;
};

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = `${baseUrl}${API_PREFIX}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return params ? `${url}?${params}` : url;
}

function pickApiErrorExtras(payload: Record<string, unknown>): Partial<ApiError> {
  const extras: Partial<ApiError> = {};
  if (Array.isArray(payload.fieldErrors)) extras.fieldErrors = payload.fieldErrors as ApiError['fieldErrors'];
  if (typeof payload.details === 'object' && payload.details !== null) {
    extras.details = payload.details as Record<string, unknown>;
  }
  if (typeof payload.traceId === 'string') extras.traceId = payload.traceId;
  return extras;
}

/** body 는 이미 JSON 문자열이다 */
type SendOptions = Omit<RequestOptions, 'body'> & { body?: string };

/** fetch 한 번. 실패하면 언제나 ApiError 를 던진다 */
async function send<T>(path: string, options: SendOptions, accessToken: string | null): Promise<T> {
  const { method = 'GET', body, query, timeoutMs = DEFAULT_TIMEOUT_MS, okStatus } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  let text: string;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body,
      signal: controller.signal,
      // 가린 이름과 전화번호, 검색어가 든 주소를 브라우저 디스크 캐시에 남기지 않는다
      cache: 'no-store',
      // 토큰은 헤더로만 보낸다. 쿠키는 쓰지 않는다(gateway CORS 가안)
      credentials: 'omit',
    });
    text = await response.text();
  } catch {
    if (controller.signal.aborted) {
      throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.');
    }
    throw apiError('NETWORK_ERROR', '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const payload = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
    throw {
      ...apiError(
        typeof payload.code === 'string' ? payload.code : `HTTP_${response.status}`,
        typeof payload.message === 'string' ? payload.message : '요청을 처리하지 못했어요.',
        response.status,
      ),
      ...pickApiErrorExtras(payload),
    } satisfies ApiError;
  }
  if (okStatus !== undefined && response.status !== okStatus) throw apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', response.status);
  return data as T;
}

/** 받는 쪽이 고쳐도 다른 곳에 번지지 않게 매번 새로 만든다 */
function sessionEnded(): ApiError {
  return apiError('SESSION_ENDED', '로그인 시간이 끝났어요. 다시 로그인해 주세요.', 401);
}

export function isTokenPair(value: unknown): value is TokenPair {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return ['accessToken', 'accessTokenExpiresAt', 'refreshToken', 'refreshTokenExpiresAt'].every(
    (key) => typeof v[key] === 'string' && v[key] !== '',
  );
}

let refreshing: { login: number; done: Promise<boolean> } | null = null;

/**
 * refresh 토큰으로 새 토큰을 받는다. 같은 로그인이 이미 받는 중이면 그 결과를 같이 기다린다(한 번만).
 * true = 새 토큰 저장됨, false = 이 로그인이 끝남(기다리는 사이 다른 로그인으로 바뀐 때도). 네트워크 오류 같은 그 밖의 실패는 그대로 던진다.
 * 429, 5xx, 시간 초과면 로그인을 그대로 둔다. 서버가 교체를 마쳤는데 응답만 잃었다면 다음 재발급은 옛 refresh 라
 * 재사용으로 판정되어 로그인이 끝난다(확정 11). 다시 로그인하면 된다.
 */
export function refreshTokens(): Promise<boolean> {
  const session = getSession();
  const login = currentLogin();
  if (!session || login === null) return Promise.resolve(false);
  if (refreshing?.login === login) return refreshing.done;

  const mine = {
    login,
    done: refreshOnce(session, login).finally(() => {
      if (refreshing === mine) refreshing = null;
    }),
  };
  refreshing = mine;
  return mine.done;
}

async function refreshOnce(session: AdminSession, login: number): Promise<boolean> {
  if (isRefreshExpired(session)) {
    endSession('expired');
    return false;
  }
  try {
    const result = await send<AdminRefreshResponse>(
      REFRESH_PATH,
      { method: 'POST', body: JSON.stringify({ refreshToken: session.refreshToken }) },
      null,
    );
    // 기다리는 사이 로그아웃하거나 다시 로그인했으면 옛 로그인의 토큰을 저장하지 않는다
    if (currentLogin() !== login) return false;
    if (!isTokenPair(result?.tokens)) {
      endSession('expired');
      return false;
    }
    replaceTokens(result.tokens);
    return true;
  } catch (error) {
    // REFRESH_TOKEN_INVALID(만료, 폐기, 재사용)와 그 밖의 401 은 로그인을 끝낸다
    if (isApiError(error) && error.status === 401) {
      if (currentLogin() === login) endSession('expired');
      return false;
    }
    throw error;
  }
}

/**
 * 관리자 API 요청. auth 가 기본(true)이면 저장된 access 토큰을 붙이고, 401 이면 재발급 뒤 한 번 다시 보낸다.
 * - 로그인 정보가 없거나 로그인한 때부터 8시간이 지났으면 보내지 않고 SESSION_ENDED(401)를 던진다
 * - 재발급이 끝난 뒤에 도착한 옛 토큰의 401 은 재발급하지 않고 새 토큰으로 다시 보낸다
 * - 요청을 시작한 로그인과 지금 로그인이 같을 때만 다시 보낸다. 재반환 같은 요청이 다른 운영자 이름으로 나가지 않게
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  // 다시 보낼 때도 처음 내용 그대로 나가게 여기서 한 번만 문자열로 만든다
  const fixed: SendOptions = { ...options, body: options.body === undefined ? undefined : JSON.stringify(options.body) };
  if (options.auth === false) return send<T>(path, fixed, null);

  const session = getSession();
  const login = currentLogin();
  if (!session) throw sessionEnded();
  if (isRefreshExpired(session)) {
    endSession('expired');
    throw sessionEnded();
  }
  const usedToken = session.accessToken;
  try {
    return await send<T>(path, fixed, usedToken);
  } catch (error) {
    if (!isApiError(error) || error.status !== 401 || options.refreshOn401 === false) throw error;
  }

  if (currentLogin() !== login) throw sessionEnded();
  if (getSession()?.accessToken === usedToken) await refreshTokens();

  // 재발급을 기다리는 사이에도 로그인이 끝나거나 바뀔 수 있다
  const retryToken = currentLogin() === login ? getSession()?.accessToken : undefined;
  if (!retryToken) throw sessionEnded();
  try {
    return await send<T>(path, fixed, retryToken);
  } catch (error) {
    if (isApiError(error) && error.status === 401) {
      // 새 토큰도 거절됨 = 로그아웃된 로그인(확정 10). 다시 갱신하지 않는다
      if (currentLogin() === login) endSession('expired');
      throw sessionEnded();
    }
    throw error;
  }
}
