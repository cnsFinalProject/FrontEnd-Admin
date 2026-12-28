// 주소표 · 주인: 진성민
// app/ 은 주소만 정한다. 화면은 src/features/ 에 있다(앱 FrontEnd 의 docs/structure.md 원칙 4 와 같다).
import type { ReactElement } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { MENU, HOME_PATH, LOGIN_PATH, type MenuKey } from '../domain/menu.ts';
import { ADM05Contracts } from '../features/contracts/ADM05Contracts.tsx';
import { AdminLayout } from '../features/layout/AdminLayout.tsx';
import { ADM01Login } from '../features/login/ADM01Login.tsx';
import { ADM04Members } from '../features/members/ADM04Members.tsx';
import { ADM03Issues } from '../features/issues/ADM03Issues.tsx';
import { ADM02Overview } from '../features/overview/ADM02Overview.tsx';
import { ADM08Services } from '../features/services/ADM08Services.tsx';
import { ScreenPlaceholder } from '../features/placeholder/ScreenPlaceholder.tsx';
import { ADM06Transfers } from '../features/transfers/ADM06Transfers.tsx';
import { RequireLogin } from './RequireLogin.tsx';
import { NotFound, RouteError } from './RouteError.tsx';

/** 만든 화면. 여기 없는 메뉴는 자리 화면을 보인다 */
const SCREENS: Partial<Record<MenuKey, ReactElement>> = {
  contracts: <ADM05Contracts />,
  members: <ADM04Members />,
  overview: <ADM02Overview />,
  issues: <ADM03Issues />,
  services: <ADM08Services />,
  transfers: <ADM06Transfers />,
};

export const router = createBrowserRouter([
  { path: LOGIN_PATH, element: <ADM01Login />, errorElement: <RouteError /> },
  {
    path: '/',
    element: (
      <RequireLogin>
        <AdminLayout />
      </RequireLogin>
    ),
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to={HOME_PATH} replace /> },
      ...MENU.map((item) => ({ path: item.path.slice(1), element: SCREENS[item.key] ?? <ScreenPlaceholder item={item} /> })),
      { path: '*', element: <NotFound /> },
    ],
  },
]);
