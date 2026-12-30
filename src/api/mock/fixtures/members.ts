// 회원 조회 목업 데이터 · 주인: 진성민
// 모두 지어낸 회원이다. 20412, 20437 은 피그마 04b, 04c 의 예시 값이고 이름, 휴대폰은 처음부터 가린 값만 둔다.
// loginId 는 목업이 「정확히 맞을 때만」 찾는 데만 쓰고 응답에는 넣지 않는다.

import { endSession } from '../../../lib/session.ts';
import type { AdminMember, AdminMemberDetailResponse, AdminMemberSearchResponse } from '../../../types/index.ts';
import { MOCK_DELAY_MS, mockFail } from '../index.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** 가입 대기 회원은 언제 열어도 남은 날이 같게 지금 시각에서 계산한다 */
function pending(now: number, left: number): Pick<AdminMember, 'createdAt' | 'pendingExpiresAt'> {
  const expires = now + left;
  return { createdAt: new Date(expires - 7 * DAY).toISOString(), pendingExpiresAt: new Date(expires).toISOString() };
}

type MockMember = { loginId: string | null; member: AdminMember };

function active(userId: number, loginId: string, nameMasked: string, phoneEnd: string, over: Partial<AdminMember> = {}): MockMember {
  return {
    loginId,
    member: {
      userId,
      // user-service 의 PersonalInfoMasker 와 같게 앞 두 글자만 남기고 나머지는 글자 수만큼 가린다
      loginIdMasked: loginId.slice(0, 2) + '*'.repeat(loginId.length - 2),
      nameMasked,
      phoneMasked: `010-****-${phoneEnd}`,
      status: 'ACTIVE',
      identityVerified: true,
      primaryAccountSet: true,
      createdAt: '2026-10-02T00:15:00Z',
      pinLocked: false,
      signupStep: null,
      pendingExpiresAt: null,
      ...over,
    },
  };
}

export function mockMembers(now: number = Date.now()): MockMember[] {
  return [
    active(20412, 'doyunpark01', '박*윤', '5521', { pinLocked: true }),
    active(20418, 'harin22', '이*린', '3307'),
    active(20437, 'seoyoon12', '최*서', '6604', {
      status: 'PENDING', primaryAccountSet: false, signupStep: 'ACCOUNT', ...pending(now, 5 * DAY + 2 * HOUR),
    }),
    active(20438, 'minho77', '정*호', '1180', {
      status: 'PENDING', primaryAccountSet: false, signupStep: 'ACCOUNT', ...pending(now, 3 * HOUR + HOUR / 2),
    }),
    active(20301, 'stop01', '한*우', '4412', { status: 'SUSPENDED' }),
    // 탈퇴하면 PIN 만 지우고 가린 값과 본인인증, 주계좌는 남는다(user-service 의 탈퇴 처리와 INT-USR-06)
    active(20302, 'leave01', '오*진', '9035', { status: 'WITHDRAWN' }),
    // 가입 대기 7일이 지나면 user 서비스가 가린 값은 모두 null, 본인인증과 주계좌는 false 로 준다(INT-USR-06, user-service #66)
    {
      ...active(20303, 'expired', '', '', {
        status: 'EXPIRED', loginIdMasked: null, nameMasked: null, phoneMasked: null, identityVerified: false, primaryAccountSet: false,
      }),
      loginId: null,
    },
    // 검색은 되지만 상세에서 실패하는 회원
    active(20491, 'gone01', '강*수', '7001'),
    active(20492, 'down02', '강*미', '7002'),
    active(20493, 'audit02', '강*현', '7003'),
  ];
}

/** 검색어로 실패 화면을 여는 스위치. 목업에서만 쓴다 */
const FAILURES: Record<string, () => never> = {
  down01: () => mockFail('UPSTREAM_UNAVAILABLE', '회원 서비스가 답하지 않아요.', 503),
  audit01: () => mockFail('AUDIT_LOG_FAILED', '조회 기록을 남기지 못했어요.', 503),
  forbid01: () => mockFail('FORBIDDEN', '권한이 없어요.', 403),
  offline01: () => mockFail('NETWORK_ERROR', '서버에 연결하지 못했어요.', 0),
  expire01: () => {
    endSession('expired');
    return mockFail('SESSION_ENDED', '로그인 시간이 끝났어요. 다시 로그인해 주세요.', 401);
  },
};

const DETAIL_FAILURES: Record<number, () => never> = {
  20491: () => mockFail('MEMBER_NOT_FOUND', '없는 회원이에요.', 404),
  20492: FAILURES.down01,
  20493: FAILURES.audit01,
};

/** slow01 은 3초 뒤에 답한다. 불러오는 중 화면과 늦게 온 답을 볼 때 쓴다 */
export function mockDelay(query: string): number {
  return query.trim().toLowerCase() === 'slow01' ? 3000 : MOCK_DELAY_MS;
}

/** API-ADM-03 목업. 상세에만 있는 값(PIN 잠김, 가입 단계, 기한)은 주지 않는다 */
export function mockSearchMembers(query: string, now: number = Date.now()): AdminMemberSearchResponse {
  const q = query.trim().toLowerCase();
  if (!q) mockFail('VALIDATION_FAILED', '검색어를 입력해 주세요.', 400);
  if (Object.hasOwn(FAILURES, q)) FAILURES[q]();
  const wanted = q === 'slow01' ? 'harin22' : q;
  const found = mockMembers(now).filter(({ loginId, member }) => loginId === wanted || String(member.userId) === wanted);
  return {
    items: found.map(({ member }) => ({
      userId: member.userId,
      loginIdMasked: member.loginIdMasked,
      nameMasked: member.nameMasked,
      phoneMasked: member.phoneMasked,
      status: member.status,
      identityVerified: member.identityVerified,
      primaryAccountSet: member.primaryAccountSet,
      createdAt: member.createdAt,
    })),
  };
}

/** API-ADM-11 목업 */
export function mockGetMember(userId: number, now: number = Date.now()): AdminMemberDetailResponse {
  DETAIL_FAILURES[userId]?.();
  const found = mockMembers(now).find(({ member }) => member.userId === userId);
  if (!found) mockFail('MEMBER_NOT_FOUND', '없는 회원이에요.', 404);
  return { member: found.member };
}
