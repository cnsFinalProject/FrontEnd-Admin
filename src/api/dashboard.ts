// 운영 현황 · 주인: 진성민
// API-ADM-02(API 명세 초안 v0.6.67), F-ADM-02. 조회 기록을 남기지 않는다.
import { readDashboard, type DashboardView } from '../domain/dashboard.ts';
import type { AdminDashboardResponse } from '../types/operations.ts';
import { apiError, request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

export async function getDashboard(): Promise<DashboardView> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/dashboard.ts').then(({ mockDashboard, mockDelay }) => mockCall(() => mockDashboard(), mockDelay()))
    : await request<AdminDashboardResponse>('/admin/dashboard');
  const view = readDashboard(result);
  if (!view) throw apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', 200);
  return view;
}
