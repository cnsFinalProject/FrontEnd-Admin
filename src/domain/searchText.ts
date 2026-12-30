// 검색칸에 넣은 값을 보내기 전에 보는 규칙(회원, 계약, 거래) · 주인: 진성민

/**
 * 검색어는 50자까지만 보낸다. 서버가 저장할 수 있는 가장 긴 값이라, 이보다 길면 맞는 것이 있을 수 없다.
 * - 아이디 50자(user tb_mbr_crdnl_m.lgn_id. 가입할 때는 20자까지), 회원번호 19자리
 * - 문서번호 40자(contract, trade 의 doc_no), 요청번호 36자(trade tb_rmt_t.dmnd_no)
 *
 * 아주 긴 주소(약 4,000자)는 gateway 가 414 로 막는데 그 답에 CORS 헤더가 없다. 웹과 gateway 의 주소가 다른 배포에서는
 * 브라우저가 답을 버려 연결 끊김으로 보이므로 여기서 먼저 막는다.
 */
export const MAX_SEARCH_LENGTH = 50;

/** 보내면 안 되는 이유. 보내도 되면 null. query 는 앞뒤 빈칸을 지운 값 */
export function searchTextError(query: string, emptyMessage: string): string | null {
  if (query === '') return emptyMessage;
  return query.length > MAX_SEARCH_LENGTH ? `너무 길어요. ${MAX_SEARCH_LENGTH}자까지 입력할 수 있어요` : null;
}
