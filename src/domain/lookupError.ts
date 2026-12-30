// 조회 실패 안내(회원, 계약, 거래) · 주인: 진성민
// 피그마 07 불러오지 못함, 07b 조회 기록을 저장하지 못함. 오류 코드는 API 명세 초안 v0.6.59 「오류 코드」 탭.
// 결과 없음(0건), 없는 대상(404), 맡은 서비스 무응답(503)을 나눈다(F-ADM-03).

import type { ApiError } from '../types/index.ts';

export type LookupErrorView = {
  title: string;
  lines: string[];
  note: string | null;
  /** retry = 같은 조회를 다시, search = 검색으로 돌아가기, null = 버튼 없음 */
  action: 'retry' | 'search' | null;
};

/** object 는 「회원을」처럼 조사까지, service 는 「회원 서비스」 */
export type LookupTarget = { object: string; service: string };

const NOT_ZERO = '결과가 0건인 것과는 달라요';
const LATER = '잠시 뒤 다시 불러와 주세요.';

/** 명세가 정한, 찾는 대상이 없다는 코드(API-ADM-05, 11, 12) */
const TARGET_NOT_FOUND = ['MEMBER_NOT_FOUND', 'CONTRACT_NOT_FOUND', 'TRANSFER_NOT_FOUND'];

export function lookupErrorView(error: ApiError, target: LookupTarget): LookupErrorView {
  if (error.code === 'AUDIT_LOG_FAILED') {
    return {
      title: '조회 기록을 남기지 못했어요',
      lines: ['기록이 남지 않으면 결과도 보여 주지 않아요.', LATER],
      note: '회원, 계약, 거래를 볼 때 똑같이 나와요',
      action: 'retry',
    };
  }
  if (error.status === 403) {
    return { title: '볼 수 있는 권한이 없어요', lines: [`이 계정으로는 ${target.object} 볼 수 없어요.`], note: null, action: null };
  }
  // 그 밖의 404(아직 없는 API 의 NOT_FOUND, 앞단이 준 JSON 이 아닌 HTTP_404)는 대상이 없다는 답이 아니다. 불러오지 못함으로 보낸다
  if (error.status === 404 && TARGET_NOT_FOUND.includes(error.code)) {
    return { title: `${target.object} 찾지 못했어요`, lines: ['번호를 다시 확인해 주세요.'], note: null, action: 'search' };
  }
  const title = `${target.object} 불러오지 못했어요`;
  // 긴 검색어는 보내기 전에 막는다(domain/searchText.ts). 그래도 gateway 가 긴 주소를 414 로 막으면 다시 보내도 또 막히므로
  // 400 처럼 검색으로 돌려보낸다. 웹과 gateway 의 주소가 다르면 414 를 읽지 못해 여기로 오지 않는다(NETWORK_ERROR)
  if (error.status === 400 || error.status === 414) return { title, lines: ['입력한 값을 확인하고 다시 찾아 주세요.'], note: null, action: 'search' };
  if (error.code === 'UPSTREAM_UNAVAILABLE') {
    return { title, lines: [`${target.service}가 답하지 않아요.`, LATER], note: NOT_ZERO, action: 'retry' };
  }
  if (error.status === 429) {
    // 로그인과 토큰 재발급을 합쳐 IP 하나에 1분 10번(gateway). 재발급이 막히면 조회 화면에도 온다
    return { title, lines: ['요청이 많아 잠시 막혔어요.', '1분 뒤 다시 불러와 주세요.'], note: NOT_ZERO, action: 'retry' };
  }
  if (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT') {
    return { title, lines: ['서버에 연결하지 못했어요.', LATER], note: NOT_ZERO, action: 'retry' };
  }
  return { title, lines: [LATER], note: NOT_ZERO, action: 'retry' };
}
