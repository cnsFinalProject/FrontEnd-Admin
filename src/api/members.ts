// 회원 조회 · 주인: 진성민
// API-ADM-03 회원 조회, API-ADM-11 회원 상세 조회(API 명세 초안 v0.6.96). F-ADM-03, F-ADM-07. 실제 gateway, admin-service, user-service 로 확인함(2026-12-30).
// 부를 때마다 서버에 조회 기록이 한 줄 남는다. 화면은 lib/auditedLookup.ts 로 불러 저절로 다시 부르지 않게 한다.
// 아이디와 회원번호는 여기서 요청을 만들 때만 쓰고 브라우저 주소에 넣거나 콘솔에 적지 않는다.
// 다만 요청이 실패하면 브라우저가 스스로 개발자 도구에 요청 주소(q 포함)를 보인다. q 는 명세의 자리라 여기서 막을 수 없다.

import type { AdminMember, AdminMemberDetailResponse, AdminMemberSearchResponse, AdminMemberSummary } from '../types/index.ts';
import { isUtcTime } from '../lib/day.ts';
import { apiError, request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

/** 값이 없으면 null 로 오는 자리. 명세 공통 규칙이 「값이 없어도 필드는 빼지 않고 null」이라 필드가 빠진 것은 받지 않는다 */
function isTextOrEmpty(value: unknown): boolean {
  return value === null || typeof value === 'string';
}

/**
 * API-ADM-03 items[] 하나. 명세의 필드가 모두 있어야 한다. 빠지거나 타입이 다르면 화면이 「아직」, 「없음」, 「—」처럼 다른 뜻으로 보인다.
 * 상태는 글자인지만 본다. 모르는 상태도 받은 값 그대로 보이기 때문이다(domain/member.ts)
 */
function isSummary(value: unknown): value is AdminMemberSummary {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    Number.isSafeInteger(v.userId) &&
    typeof v.status === 'string' &&
    v.status !== '' &&
    typeof v.identityVerified === 'boolean' &&
    typeof v.primaryAccountSet === 'boolean' &&
    [v.loginIdMasked, v.nameMasked, v.phoneMasked, v.createdAt].every(isTextOrEmpty)
  );
}

/**
 * API-ADM-11 member. 여기서 더 오는 세 필드도 빠지면 받지 않는다.
 * - pinLocked: 화면은 이용 중(ACTIVE)일 때만 PIN 을 보인다. PIN 이 아직 없는 회원처럼 그 밖의 상태에서는 null 도 받는다
 * - pendingExpiresAt: UTC 시각이 아니면 남은 시간이 틀리거나 「기한 지남」으로 보이므로 막는다. 빈 글은 null 처럼 「—」로 보인다
 * - signupStep: 모르는 값이면 화면이 받지 못했다고 보인다
 */
function isMember(value: unknown): value is AdminMember {
  if (!isSummary(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    (typeof v.pinLocked === 'boolean' || (v.pinLocked === null && v.status !== 'ACTIVE')) &&
    isTextOrEmpty(v.signupStep) &&
    isTextOrEmpty(v.pendingExpiresAt) &&
    (!v.pendingExpiresAt || isUtcTime(v.pendingExpiresAt))
  );
}

/** 가입 신청 시각이 UTC 시각이 아니면 그 칸만 비워 「—」로 보인다. 회원 전체를 못 보게 하지는 않는다 */
function withReadableTime<T extends AdminMemberSummary>(member: T): T {
  return !member.createdAt || isUtcTime(member.createdAt) ? member : { ...member, createdAt: '' };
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
  if (!Array.isArray(result?.items) || !result.items.every(isSummary)) throw badResponse();
  return result.items.map(withReadableTime);
}

/** API-ADM-11. 제목은 누른 회원번호라, 다른 회원의 상세가 오면 두 사람이 섞여 보이지 않게 실패로 보낸다 */
export async function getMember(userId: number): Promise<AdminMember> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/members.ts').then(({ mockGetMember }) => mockCall(() => mockGetMember(userId)))
    : await request<AdminMemberDetailResponse>(`/admin/members/${userId}`);
  if (!isMember(result?.member) || result.member.userId !== userId) throw badResponse();
  return withReadableTime(result.member);
}
