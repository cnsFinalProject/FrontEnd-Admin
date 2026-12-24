// 회원 조회 · 주인: 진성민
// API-ADM-03 회원 조회, API-ADM-11 회원 상세 조회(API 명세 초안 v0.6.59). F-ADM-03, F-ADM-07.
// 부를 때마다 서버에 조회 기록이 한 줄 남는다. 화면은 lib/auditedLookup.ts 로 불러 저절로 다시 부르지 않게 한다.
// 아이디와 회원번호는 여기서 요청을 만들 때만 쓰고 콘솔이나 브라우저 주소에 남기지 않는다.

import type { AdminMember, AdminMemberDetailResponse, AdminMemberSearchResponse, AdminMemberSummary } from '../types/index.ts';
import { request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

/** API-ADM-03. 아이디나 회원번호가 정확히 맞는 회원(0건 또는 1건). 대소문자는 서버가 맞춘다(확정 44) */
export async function searchMembers(query: string): Promise<AdminMemberSummary[]> {
  const q = query.trim();
  const result = USE_MOCK
    ? await import('./mock/fixtures/members.ts').then(({ mockSearchMembers, mockDelay }) => mockCall(() => mockSearchMembers(q), mockDelay(q)))
    : await request<AdminMemberSearchResponse>('/admin/members', { query: { q } });
  return result.items;
}

/** API-ADM-11 */
export async function getMember(userId: number): Promise<AdminMember> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/members.ts').then(({ mockGetMember }) => mockCall(() => mockGetMember(userId)))
    : await request<AdminMemberDetailResponse>(`/admin/members/${userId}`);
  return result.member;
}
