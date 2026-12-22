// 조회 캐시 · 주인: 진성민
// 앱(FrontEnd)과 같은 TanStack Query 를 쓴다. 로그인이 끝나면(로그아웃, 만료) main.tsx 가 이 캐시를 통째로 비운다(AGENTS.md 3).
import { QueryClient } from '@tanstack/react-query';
import { isApiError } from '../api/client.ts';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 401, 403 은 다시 해도 같으므로 다시 하지 않는다. 그 밖의 실패는 한 번만 다시
      retry: (failureCount, error) => !(isApiError(error) && (error.status === 401 || error.status === 403)) && failureCount < 1,
      refetchOnWindowFocus: false,
    },
  },
});
