// 06 거래 조회가 요청을 보내는 규칙 · 주인: 진성민
// 화면(ADM06Transfers.tsx)에서 떼어 두어 DOM 없이 시험한다.
import type { ApiError } from '../../types/index.ts';

/** useAuditedLookup 이 돌려주는 것 가운데 여기서 쓰는 것 */
type Lookup = { isPending: boolean; variables: string | undefined; mutate: (requestNo: string) => void; reset: () => void };

/** 빈 값이면 보내지 않고 앞 결과를 지운 뒤 false. 답을 기다리는 동안 같은 번호는 한 번만 보낸다 */
export function findTransfer(lookup: Lookup, text: string): boolean {
  const requestNo = text.trim();
  if (requestNo === '') {
    lookup.reset();
    return false;
  }
  if (!(lookup.isPending && lookup.variables === requestNo)) lookup.mutate(requestNo);
  return true;
}

/** 없는 번호는 실패가 아니라 0건이다(04d) */
export function isNotFound(error: ApiError | null): boolean {
  return error?.status === 404 && error.code === 'TRANSFER_NOT_FOUND';
}
