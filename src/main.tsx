// 시작점 · 주인: 진성민
import '@fontsource/gothic-a1/400.css';
import '@fontsource/gothic-a1/500.css';
import '@fontsource/gothic-a1/600.css';
import '@fontsource/gothic-a1/700.css';
import '@fontsource/gothic-a1/800.css';
import '@fontsource/gothic-a1/900.css';
import './ui/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { setApiBaseUrl } from './api/client.ts';
import { API_BASE_URL } from './api/config.ts';
import { router } from './app/router.tsx';
import { queryClient } from './lib/queryClient.ts';
import { getSession, subscribeSession } from './lib/session.ts';
import { applyTheme } from './ui/theme.ts';

applyTheme(document.documentElement);
setApiBaseUrl(API_BASE_URL);

// 로그인이 끝나면(로그아웃, 만료) 앞 사람의 조회 결과가 남지 않게 캐시를 비운다(AGENTS.md 3)
subscribeSession(() => {
  if (!getSession()) queryClient.clear();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
