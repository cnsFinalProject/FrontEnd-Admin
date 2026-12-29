// vite.config.ts 의 넘기기 시험 · 주인: 진성민. 실제 설정을 불러와 Origin 을 빼는 때를 본다
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import type { ConfigEnv, ProxyOptions, UserConfig } from 'vite';
import config from '../../vite.config.ts';

/** 넘기기 전에 뺀 헤더 이름 */
function removed(headers: Record<string, string>): string[] {
  const { server } = (config as (env: ConfigEnv) => UserConfig)({ mode: 'test', command: 'serve' });
  const proxy = new EventEmitter();
  const options = server?.proxy?.['/api'] as ProxyOptions;
  options.configure?.(proxy as unknown as Parameters<NonNullable<ProxyOptions['configure']>>[0], options);
  const names: string[] = [];
  proxy.emit('proxyReq', { removeHeader: (name: string) => names.push(name) }, { headers });
  return names;
}

test('개발 서버의 화면이 보낸 요청에서만 Origin 을 빼고, 다른 주소에서 온 것은 그대로 넘겨 gateway 가 막게 한다', () => {
  const host = '127.0.0.1:5173';
  assert.deepEqual(removed({ host, origin: 'http://127.0.0.1:5173' }), ['origin']);
  for (const origin of ['http://evil.test', 'http://127.0.0.1:5174', 'http://localhost:5173', 'null']) assert.deepEqual(removed({ host, origin }), []);
  assert.deepEqual(removed({ host }), []);
});
