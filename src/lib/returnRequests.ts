// 재반환 요청 기억 · 주인: 진성민
// 화면을 떠나도 방금 보낸 재반환을 잊지 않게 로그인한 동안 메모리에 둔다. 저장소에는 남기지 않아 새로 고치면 사라진다.
//
// 버튼을 다시 여는 기준(API-ADM-13, F-ADM-06 「목록을 새로 불러오면 실제 상태가 보인다」):
// - 보내는 중: 열지 않는다
// - 접수(202), 모름(UNKNOWN, 시간 초과, 연결 끊김): 운영자가 결과 창을 확인하고, 그 뒤에 시작한 목록 조회가 송금까지 답했을 때 연다.
//   목록에서 빠졌으면 반환 보류가 아니라 이 버튼으로 할 일이 없는 것이고(아직 처리 중일 수 있다), 반환 보류로 남아 있으면 서버가 다시 누를 수 있다고 알려 준 것이다
// - 그 밖의 답: 이번 요청이 실행되지 않은 것이라 바로 연다

import { isApiError } from '../api/client.ts';
import { retryReturn } from '../api/issues.ts';
import type { IssueListView } from '../domain/issueList.ts';
import { retryOutcome, type RetryOutcome } from '../domain/returnRetry.ts';
import type { Issue } from '../types/operations.ts';
import { currentLogin, subscribeSession } from './session.ts';

export type ReturnRequest = {
  issue: Issue;
  state: 'sending' | 'accepted' | 'unknown';
  /** 운영자가 결과 창을 확인한 순서. 아직이면 null */
  seenAt: number | null;
};

/** 송금 번호(transferId)마다 하나 */
export type ReturnRequests = ReadonlyMap<number, ReturnRequest>;

let requests: ReturnRequests = new Map();
let owner: number | null = null;
/** 확인과 목록 조회 가운데 무엇이 먼저였는지 가리는 번호. PC 시계를 쓰지 않는다 */
let order = 0;
const listeners = new Set<() => void>();

function replace(next: ReturnRequests): void {
  requests = next;
  listeners.forEach((listener) => listener());
}

function put(id: number, request: ReturnRequest | null): void {
  const next = new Map(requests);
  if (request) next.set(id, request);
  else next.delete(id);
  replace(next);
}

// 로그아웃하거나 다시 로그인하면 지운다. 토큰만 바뀐 것은 같은 로그인이다
subscribeSession(() => {
  if (requests.size > 0 && currentLogin() !== owner) replace(new Map());
});

export function getReturnRequests(): ReturnRequests {
  return requests;
}

export function subscribeReturnRequests(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 재반환을 한 번 보낸다. 같은 송금이 아직 기억에 있으면 보내지 않고 null, 기다리는 사이 로그인이 바뀌어도 null */
export async function sendReturn(issue: Issue, reason: string): Promise<RetryOutcome | null> {
  const id = issue.targetId;
  if (requests.has(id)) return null;
  const mine: ReturnRequest = { issue, state: 'sending', seenAt: null };
  owner = currentLogin();
  put(id, mine);
  let outcome: RetryOutcome;
  try {
    await retryReturn(id, reason);
    outcome = 'accepted';
  } catch (error) {
    outcome = isApiError(error) ? retryOutcome(error) : 'unknown';
  }
  if (requests.get(id) !== mine) return null;
  put(id, outcome === 'accepted' || outcome === 'unknown' ? { ...mine, state: outcome } : null);
  return outcome;
}

/**
 * 답은 왔는데 운영자가 아직 확인하지 않은 재반환. 처음 목록이나 오류가 온 뒤에만 준다.
 * 첫 조회가 진행 중일 때 「목록 새로 보기」를 누르면 새로 부르지 않고 그 조회를 그대로 써서, 확인하기 전에 시작한 목록이라 믿지 못하고 줄이 묶인다.
 */
export function unseenReturn(all: ReturnRequests, listSettled: boolean): ReturnRequest | undefined {
  if (!listSettled) return undefined;
  return [...all.values()].find((request) => request.state !== 'sending' && request.seenAt === null);
}

/** 결과 창에서 「목록 새로 보기」를 눌렀다. 이 뒤에 시작한 조회부터 믿는다 */
export function markReturnSeen(id: number): void {
  const request = requests.get(id);
  if (request && request.state !== 'sending') put(id, { ...request, seenAt: ++order });
}

/** 목록 조회를 시작할 때 부르고, 받은 번호를 confirmReturns 에 넘긴다 */
export function startListRead(): number {
  return ++order;
}

/** 새로 받은 목록으로 기억을 지운다. 여전히 반환 보류인 건을 돌려준다(03e) */
export function confirmReturns(view: IssueListView, read: number): Issue | null {
  if (view.sourcesDown.includes('trade')) return null;
  let held: Issue | null = null;
  for (const [id, { seenAt }] of requests) {
    if (seenAt === null || seenAt > read) continue;
    const found = view.issues.find((issue) => issue.type !== 'DOCUMENT' && issue.targetId === id);
    // 못 읽은 줄이 있거나 건수가 맞지 않으면 빠진 것인지 알 수 없다
    if (!found && (view.missing > 0 || view.mismatch)) continue;
    put(id, null);
    if (found?.issueKind === 'RETURN_HELD') held ??= found;
  }
  return held;
}
