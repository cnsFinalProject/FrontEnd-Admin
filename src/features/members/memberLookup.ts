// 04 회원 조회가 요청을 보내고 비우는 규칙 · 주인: 진성민
// 화면(ADM04Members.tsx)에서 떼어 두어 DOM 없이 시험한다.
import { searchTextError } from '../../domain/searchText.ts';

/** useAuditedLookup 이 돌려주는 것 가운데 여기서 쓰는 것 */
type Lookup = { isPending: boolean; variables: string | undefined; mutate: (query: string) => void; reset: () => void };

/** 빈 값이나 너무 긴 값이면 보내지 않고 안내할 글을 준다. 이때 앞 결과도 지워, 오류 글과 앞 회원이 함께 보이지 않게 한다 */
export function findMember(search: Lookup, text: string): string | null {
  const query = text.trim();
  const error = searchTextError(query, '아이디나 회원번호를 입력해 주세요');
  if (error) {
    search.reset();
    return error;
  }
  // 답을 기다리는 동안 같은 검색을 다시 눌러 조회 기록이 두 줄 남지 않게
  if (!(search.isPending && search.variables === query)) search.mutate(query);
  return null;
}

/** 처음 검색칸으로. 상세를 비워야 기다리던 상세가 늦게 와도 열리지 않는다 */
export function backToSearch(search: Pick<Lookup, 'reset'>, detail: Pick<Lookup, 'reset'>): void {
  detail.reset();
  search.reset();
}
