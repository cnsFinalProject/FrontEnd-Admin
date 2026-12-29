// 테스트 도우미 · 주인: 진성민. 테스트에서만 불러온다
import { setSessionStorageForTest } from '../lib/session.ts';
import type { TokenPair } from '../types/index.ts';

/** sessionStorage 대신 쓰는 메모리 저장소 */
export function memoryStorage() {
  const map = new Map<string, string>();
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    map,
  };
  setSessionStorageForTest(storage);
  return storage;
}

export function tokens(n: number, now = Date.now()): TokenPair {
  return {
    accessToken: `access-${n}`,
    accessTokenExpiresAt: new Date(now + 15 * 60_000).toISOString(),
    refreshToken: `refresh-${n}`,
    refreshTokenExpiresAt: new Date(now + 8 * 3_600_000).toISOString(),
  };
}

export type Call = { url: string; method: string; headers: Record<string, string>; body: unknown; cache?: RequestCache; keepalive?: boolean };

export function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

/** fetch 를 바꿔 끼우고 부른 기록을 남긴다. restore() 로 되돌린다 */
export function fakeFetch(handler: (call: Call) => Response | Promise<Response>) {
  const original = globalThis.fetch;
  const calls: Call[] = [];
  globalThis.fetch = (async (input: string | URL, init: RequestInit = {}) => {
    const call: Call = {
      url: String(input),
      method: init.method ?? 'GET',
      headers: { ...(init.headers as Record<string, string>) },
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
      cache: init.cache,
      keepalive: init.keepalive,
    };
    calls.push(call);
    return handler(call);
  }) as typeof fetch;
  return { calls, restore: () => void (globalThis.fetch = original) };
}

/** 응답을 잡아 두었다가 release() 로 풀어 동시에 도착하게 만든다 */
export function gate() {
  let release!: () => void;
  const opened = new Promise<void>((resolve) => (release = resolve));
  return { opened, release };
}
