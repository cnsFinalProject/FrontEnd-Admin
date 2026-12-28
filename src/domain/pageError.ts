// 목록과 집계 화면(운영 현황, 이상 건, 서비스 상태)의 실패 안내 · 주인: 진성민
// 검색 화면의 lookupErrorView 와 같은 글을 쓰되, 검색칸이 없어 400 과 404 도 다시 불러오기로 안내한다.
import type { ApiError } from '../types/index.ts';
import { lookupErrorView, type LookupErrorView, type LookupTarget } from './lookupError.ts';

export function pageErrorView(error: ApiError, target: LookupTarget): LookupErrorView {
  const searchOnly = error.status === 400 || error.status === 404;
  return lookupErrorView(searchOnly ? { ...error, code: 'UNEXPECTED', status: 500 } : error, target);
}
