// 06 거래 조회가 요청을 보내는 규칙 · 주인: 진성민
// 화면(ADM06Transfers.tsx)에서 떼어 두어 DOM 없이 시험한다.
import { searchTextError } from '../../domain/searchText.ts';
import type { ApiError } from '../../types/index.ts';

/** useAuditedLookup 이 돌려주는 것 가운데 여기서 쓰는 것 */
type Lookup = { isPending: boolean; variables: string | undefined; mutate: (requestNo: string) => void; reset: () => void };

/** 보내면 안 되는 이유. 보내도 되면 null */
export function requestNoError(text: string): string | null {
  return searchTextError(text.trim(), '요청번호를 입력해 주세요');
}

/** 빈 값이나 너무 긴 값이면 보내지 않고 앞 결과를 지운 뒤 안내할 글을 준다. 답을 기다리는 동안 같은 번호는 한 번만 보낸다 */
export function findTransfer(lookup: Lookup, text: string): string | null {
  const requestNo = text.trim();
  const error = requestNoError(text);
  if (error) {
    lookup.reset();
    return error;
  }
  if (!(lookup.isPending && lookup.variables === requestNo)) lookup.mutate(requestNo);
  return null;
}

/** 없는 번호는 실패가 아니라 0건이다(04d) */
export function isNotFound(error: ApiError | null): boolean {
  return error?.status === 404 && error.code === 'TRANSFER_NOT_FOUND';
}
