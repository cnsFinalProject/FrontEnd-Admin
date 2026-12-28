// 관리자 웹 공통 타입 · 주인: 진성민
// 이름과 모양은 API 명세 초안 v0.6.54 「공통 데이터 정의」, API-ADM-01·09·10 을 그대로 따른다.

/** 운영자 역할(tb_optr_m.role_cd). 1차는 세 역할 모두 같은 화면을 보고, 재반환 버튼만 ADMIN(확정 7, 13) */
export type OperatorRole = 'ADMIN' | 'RISK_MANAGER' | 'VIEWER';

export const OPERATOR_ROLES: readonly OperatorRole[] = ['ADMIN', 'RISK_MANAGER', 'VIEWER'];

/** API-ADM-01 응답 operator. name = optr_nm, role = role_cd. 화면 위쪽에 이름과 역할을 표시한다(확정 21) */
export type Operator = {
  name: string;
  role: OperatorRole;
};

/** 공통 데이터 정의 TokenPair. 관리자 access 15분, refresh 는 로그인한 때부터 8시간(갱신해도 늘지 않음) */
export type TokenPair = {
  accessToken: string;
  /** ISO-8601 UTC */
  accessTokenExpiresAt: string;
  refreshToken: string;
  /** ISO-8601 UTC */
  refreshTokenExpiresAt: string;
};

/** API-ADM-01 관리자 로그인 응답 */
export type AdminLoginResponse = {
  tokens: TokenPair;
  operator: Operator;
};

/** API-ADM-09 관리자 토큰 재발급 응답. 역할과 이름은 다시 주지 않는다 */
export type AdminRefreshResponse = {
  tokens: TokenPair;
};

/** 회원 상태(user 서비스 tb_mbr_m.stts_cd). 화면 이름은 domain/member.ts */
export type MemberStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'WITHDRAWN' | 'EXPIRED';

/** 가입 대기 회원이 다음에 할 단계. 회원은 약관과 본인인증을 마친 뒤 PENDING 으로 처음 저장되므로 user 서비스는
 * 기한이 남은 가입 대기에 ACCOUNT 만 준다(INT-USR-06, user-service #66). TERMS, IDENTITY 는 회원 API nextStep 의 나머지 값이다 */
export type SignupStep = 'TERMS' | 'IDENTITY' | 'ACCOUNT';

/** API-ADM-03 items[]. 아이디, 이름, 휴대폰은 서버가 가린 값이고 화면은 그대로 보인다. 지워진 값은 null */
export type AdminMemberSummary = {
  userId: number;
  loginIdMasked: string | null;
  nameMasked: string | null;
  phoneMasked: string | null;
  status: MemberStatus;
  identityVerified: boolean;
  primaryAccountSet: boolean;
  /** ISO-8601 UTC */
  createdAt: string;
};

/** API-ADM-03 회원 조회 응답. 정확히 맞을 때만 찾으므로 0건 또는 1건 */
export type AdminMemberSearchResponse = {
  items: AdminMemberSummary[];
};

/** API-ADM-11 member. signupStep 과 pendingExpiresAt 은 가입 대기(PENDING)일 때만 있다 */
export type AdminMember = AdminMemberSummary & {
  /** 이용 중(ACTIVE)이면 늘 true 나 false. 명세에 null 이야기는 없지만 PIN 이 아직 없는 회원은 null 도 받는다 */
  pinLocked: boolean | null;
  signupStep: SignupStep | null;
  /** ISO-8601 UTC */
  pendingExpiresAt: string | null;
};

/** API-ADM-11 회원 상세 조회 응답 */
export type AdminMemberDetailResponse = {
  member: AdminMember;
};

/**
 * 공통 데이터 정의 Error 에 HTTP 상태를 더한 것. 실패는 언제나 이 모양으로 던진다.
 * 서버 본문은 common 의 ErrorResponse(code, message, fieldErrors, details, traceId)와 같다.
 */
export type ApiError = {
  code: string;
  message: string;
  /** HTTP 상태. 네트워크 끊김, 시간 초과처럼 응답이 없으면 0 */
  status: number;
  fieldErrors?: { field: string; reason: string }[];
  details?: Record<string, unknown>;
  traceId?: string;
};
