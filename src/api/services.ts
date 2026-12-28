// 서비스 상태 · 주인: 진성민
// API-ADM-08(API 명세 초안 v0.6.67), F-ADM-08. 조회 기록을 남기지 않는다.
import { readHealth, type HealthView } from '../domain/service.ts';
import type { AdminServicesHealthResponse } from '../types/operations.ts';
import { apiError, request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

export async function getServicesHealth(): Promise<HealthView> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/services.ts').then(({ mockServicesHealth, mockDelay }) => mockCall(() => mockServicesHealth(), mockDelay()))
    : await request<AdminServicesHealthResponse>('/admin/services/health');
  const view = readHealth(result);
  if (!view) throw apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', 200);
  return view;
}
