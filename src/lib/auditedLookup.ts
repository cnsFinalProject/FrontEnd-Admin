// 조회 기록이 남는 조회(회원, 계약, 거래) · 주인: 진성민
// 부를 때마다 서버가 조회 기록을 한 줄 남긴다(F-ADM-07). 그래서 useQuery 대신 useMutation 으로, 운영자가 누를 때만 부른다.
// - 실패해도 저절로 다시 부르지 않고, 받은 결과를 화면 밖에 남겨 두었다가 다시 보여 주지 않는다
// - 다시 부르면 이전 결과는 바로 사라지고, 앞 요청의 답이 늦게 와도 새 요청의 화면을 덮지 않는다(MutationObserver 가 마지막 요청만 본다)
import { useMutation } from '@tanstack/react-query';
import type { ApiError } from '../types/index.ts';

export const AUDITED_LOOKUP = {
  retry: false,
  gcTime: 0,
  // 인터넷이 끊겼을 때 기다렸다가 나중에 저절로 보내지 않고 바로 실패로 끝낸다
  networkMode: 'always',
} as const;

export function useAuditedLookup<Input, Result>(lookup: (input: Input) => Promise<Result>) {
  return useMutation<Result, ApiError, Input>({ ...AUDITED_LOOKUP, mutationFn: lookup });
}
