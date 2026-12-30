// 05 계약 조회가 요청을 보내는 규칙 · 주인: 진성민
// 화면(ADM05Contracts.tsx)에서 떼어 두어 DOM 없이 시험한다.
import type { ContractPage } from '../../api/contracts.ts';
import { searchTextError } from '../../domain/searchText.ts';
import type { AdminContractListResponse, ContractFilter } from '../../types/lookups.ts';

/** useAuditedLookup 이 돌려주는 것 가운데 여기서 쓰는 것 */
type Lookup = {
  isPending: boolean;
  variables: ContractPage | undefined;
  mutate: (page: ContractPage) => void;
  reset: () => void;
};

/** 문서번호 하나로 찾는다. 상태와 기간은 함께 보내지 않는다(찾는 계약이 조건에 걸려 0건으로 보이지 않게) */
export function findByNumber(list: Lookup, text: string): string | null {
  const contractNo = text.trim();
  const error = searchTextError(contractNo, '문서번호를 입력해 주세요');
  if (error) {
    list.reset();
    return error;
  }
  ask(list, { contractNo });
  return null;
}

export type Condition = { status: ContractFilter['status'] | ''; from: string; to: string };

/** 상태와 기간으로 좁힌다. 날짜는 input 이 주는 YYYY-MM-DD 라 글자로 견준다. unfinished 는 날짜를 덜 적은 것 */
export function findByCondition(list: Lookup, { status, from, to }: Condition, unfinished: boolean): string | null {
  const error = unfinished ? '날짜를 끝까지 입력해 주세요' : from && to && from > to ? '시작한 날이 끝난 날보다 늦어요' : null;
  if (error) {
    list.reset();
    return error;
  }
  ask(list, { ...(status && { status }), ...(from && { from }), ...(to && { to }) });
  return null;
}

/** 답을 기다리는 동안 같은 조건을 다시 눌러 조회 기록이 두 줄 남지 않게 */
function ask(list: Lookup, filter: ContractFilter) {
  const waiting = list.isPending ? list.variables : undefined;
  if (waiting && waiting.cursor === null && JSON.stringify(waiting.filter) === JSON.stringify(filter)) return;
  list.mutate({ filter, cursor: null, shown: [] });
}

/** 「더 보기」. 이미 받은 줄을 함께 넘겨 기다리는 동안에도 보인다 */
export function askMore(list: Lookup, data: AdminContractListResponse | undefined): void {
  if (list.isPending || !list.variables || !data?.nextCursor) return;
  list.mutate({ filter: list.variables.filter, cursor: data.nextCursor, shown: data.items });
}

/** 실패한 「더 보기」를 다시. 400 처럼 같은 cursor 로는 또 실패하면(fromStart) 같은 조건으로 처음부터 찾는다. 어느 쪽이든 한 번만 보낸다 */
export function retryMore(list: Lookup, fromStart: boolean): void {
  if (list.isPending || !list.variables) return;
  list.mutate(fromStart ? { filter: list.variables.filter, cursor: null, shown: [] } : list.variables);
}
