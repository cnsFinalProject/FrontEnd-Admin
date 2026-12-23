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
