// 재반환 규칙 · 주인: 진성민
// F-TR-23, API-ADM-13. 돈이 움직이는 하나뿐인 버튼이다.
// 받아들여졌는지 확실하지 않은 답은 모두 「모름」으로 본다. 됐다고도, 안 됐다고도 말하지 않는다.

import type { ApiError, OperatorRole } from '../types/index.ts';
import type { Issue } from '../types/operations.ts';

export const REASON_MAX = 200;

/** 앞뒤 빈칸을 지운 이유. 비었거나 200자를 넘으면 null */
export function readReason(input: string): string | null {
  const reason = input.trim();
  return reason.length >= 1 && reason.length <= REASON_MAX ? reason : null;
}

/** 반환 보류 송금에만, ADMIN 에게만(확정 13). 서버도 역할과 상태를 다시 본다 */
export function canRetryReturn(role: OperatorRole | undefined, issue: Pick<Issue, 'issueKind'>): boolean {
  return role === 'ADMIN' && issue.issueKind === 'RETURN_HELD';
}

export type RetryOutcome =
  | 'accepted'
  /** 새로 불러온 목록에도 반환 보류로 남아 있음(03e) */
  | 'still-held'
  | 'audit-failed'
  | 'already-done'
  | 'not-accepted'
  | 'unknown'
  | 'forbidden'
  | 'bad-reason'
  | 'rejected';

export function retryOutcome(error: ApiError): RetryOutcome {
  if (error.code === 'AUDIT_LOG_FAILED') return 'audit-failed';
  if (error.code === 'UPSTREAM_UNAVAILABLE' && error.details?.result === 'NOT_ACCEPTED') return 'not-accepted';
  if (error.status === 409) return 'already-done';
  if (error.status === 403) return 'forbidden';
  if (error.status === 400) return 'bad-reason';
  // 시간 초과로 끝난 408 을 뺀 4xx 는 서버가 실행 전에 거절한 것이다
  if (error.status > 400 && error.status < 500 && error.status !== 408) return 'rejected';
  return 'unknown';
}

export type OutcomeView = {
  tone: 'grn' | 'red' | 'gry' | 'yel';
  mark: '✓' | '!' | '?';
  title: string;
  lines: string[];
  /** reload = 목록 새로 보기, retry = 닫기와 다시 하기, check = 목록 새로 보기와 다시 하기, close = 확인 */
  action: 'reload' | 'retry' | 'check' | 'close';
};

/**
 * 피그마 03d~03i 문구. 쓰던 연결이 끊기면 브라우저가 같은 요청을 스스로 다시 보낼 수 있다. 그때 마지막 답은 다시 보낸 요청의 것이라,
 * 「돈은 움직이지 않았어요」라고 단정하지 않고 이번 답이 뜻하는 것만 적는다(audit-failed, not-accepted).
 * accepted 의 두 줄은 가안: trade 가 접수하는 순간 반환 보류를 확인 중(UNKNOWN)으로 바꿔 은행 답이 오기 전에도 목록에서 빠진다(12.28 손호성).
 * already-done 은 제목도 가안(피그마 03g 는 「이미 처리된 건이에요」): 반환 보류가 아니면 모두 409 라, 앞서 누른 재반환이 처리 중일 때도 온다. 끝났다고 하지 않는다.
 * unknown 의 첫 줄과 끝 줄도 가안: 시간 초과뿐 아니라 202 가 아닌 답이나 읽지 못한 답도 여기로 온다. 처리 중이면 목록에 없어 거래도 보게 한다.
 * still-held 의 이유, forbidden, bad-reason, rejected 는 피그마에 없는 가안
 */
export const OUTCOMES: Record<RetryOutcome, OutcomeView> = {
  accepted: { tone: 'grn', mark: '✓', title: '재반환을 접수했어요', lines: ['목록에서 빠져도 아직 처리 중일 수 있어요.', '돈이 돌아갔는지는 거래에서 확인해 주세요.'], action: 'reload' },
  'still-held': { tone: 'red', mark: '!', title: '아직 반환 보류예요', lines: ['은행이 또 거절했거나 아직 처리하는 중일 수 있어요.', '잠시 뒤 목록을 새로 보고 확인해 주세요.'], action: 'close' },
  'audit-failed': { tone: 'red', mark: '!', title: '이번 요청은 실행하지 않았어요', lines: ['누가 왜 눌렀는지 기록하지 못했어요.', '기록이 남아야 재반환할 수 있어요.'], action: 'retry' },
  'already-done': { tone: 'gry', mark: '!', title: '지금은 재반환할 수 없는 건이에요', lines: ['그사이 상태가 바뀌었어요. 아직 처리 중일 수 있어요.', '돈이 돌아갔는지는 거래에서 확인해 주세요.'], action: 'reload' },
  'not-accepted': { tone: 'red', mark: '!', title: '재반환을 보내지 못했어요', lines: ['송금 서비스가 지금은 받을 수 없다고 답했어요.', '목록에서 지금 상태를 확인하고 다시 해 주세요.', '누른 기록은 남았어요.'], action: 'check' },
  unknown: { tone: 'yel', mark: '?', title: '접수됐는지 아직 몰라요', lines: ['접수했다는 답을 확인하지 못했어요.', '돈이 움직였을 수도 있으니 다시 누르기 전에', '목록과 거래에서 지금 상태를 먼저 확인해 주세요.'], action: 'reload' },
  forbidden: { tone: 'red', mark: '!', title: '재반환할 권한이 없어요', lines: ['ADMIN만 재반환할 수 있어요.'], action: 'close' },
  'bad-reason': { tone: 'red', mark: '!', title: '재반환하지 못했어요', lines: ['이유를 확인하고 다시 해 주세요.'], action: 'retry' },
  rejected: { tone: 'red', mark: '!', title: '재반환하지 못했어요', lines: ['목록을 새로 보고 확인해 주세요.'], action: 'reload' },
};
