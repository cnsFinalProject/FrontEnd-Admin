// 회원 조회 · 주인: 진성민
// API-ADM-03 회원 조회, API-ADM-11 회원 상세 조회(API 명세 초안 v0.6.59). F-ADM-03, F-ADM-07.
// 부를 때마다 서버에 조회 기록이 한 줄 남는다. 화면은 lib/auditedLookup.ts 로 불러 저절로 다시 부르지 않게 한다.
// 아이디와 회원번호는 여기서 요청을 만들 때만 쓰고 브라우저 주소에 넣거나 콘솔에 적지 않는다.
// 다만 요청이 실패하면 브라우저가 스스로 개발자 도구에 요청 주소(q 포함)를 보인다. q 는 명세의 자리라 여기서 막을 수 없다.

import type { AdminMember, AdminMemberDetailResponse, AdminMemberSearchResponse, AdminMemberSummary } from '../types/index.ts';
import { apiError, request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

function isObject(value: unknown): boolean {
  return typeof value === 'object' && value !== null;
}

/** 200 이지만 약속한 모양이 아니면 빈 화면이나 0건이 아니라 「불러오지 못했어요」로 보낸다 */
function badResponse() {
  return apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', 200);
}

/** API-ADM-03. 아이디나 회원번호가 정확히 맞는 회원(0건 또는 1건). 대소문자는 서버가 맞춘다(확정 44) */
export async function searchMembers(query: string): Promise<AdminMemberSummary[]> {
  const q = query.trim();
  const result = USE_MOCK
    ? await import('./mock/fixtures/members.ts').then(({ mockSearchMembers, mockDelay }) => mockCall(() => mockSearchMembers(q), mockDelay(q)))
    : await request<AdminMemberSearchResponse>('/admin/members', { query: { q } });
  if (!Array.isArray(result?.items) || !result.items.every(isObject)) throw badResponse();
  return result.items;
}

/** API-ADM-11 */
export async function getMember(userId: number): Promise<AdminMember> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/members.ts').then(({ mockGetMember }) => mockCall(() => mockGetMember(userId)))
    : await request<AdminMemberDetailResponse>(`/admin/members/${userId}`);
  if (!isObject(result?.member)) throw badResponse();
  return result.member;
}
