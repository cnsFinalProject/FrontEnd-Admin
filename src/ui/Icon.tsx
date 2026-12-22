// 메뉴 아이콘 · 주인: 진성민
// 피그마 02 왼쪽 메뉴 아이콘(약 20px, 선 1.9)을 같은 모양의 SVG 로 그렸다. 아이콘 꾸러미는 쓰지 않는다.
import type { ReactElement } from 'react';
import type { MenuKey } from '../domain/menu.ts';

const SHAPES: Record<MenuKey, ReactElement> = {
  overview: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="2" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="3.25" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="3.25" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" />
    </>
  ),
  issues: (
    <>
      <path d="M12 4.2 3 19.5h18L12 4.2z" />
      <path d="M12 10.2v4" />
      <path d="M12 17.1v.1" />
    </>
  ),
  contracts: (
    <>
      <path d="M6.5 3.5h7l4 4v13h-11z" />
      <path d="M9.5 12.5h5M9.5 16h5" />
    </>
  ),
  transfers: (
    <>
      <path d="M4.5 8.5h14M15 5l3.5 3.5L15 12" />
      <path d="M19.5 15.5h-14M9 12l-3.5 3.5L9 19" />
    </>
  ),
  members: (
    <>
      <circle cx="12" cy="8" r="3.8" />
      <path d="M4.8 20.2c1.1-3.5 3.8-5.4 7.2-5.4s6.1 1.9 7.2 5.4" />
    </>
  ),
  services: <path d="M3 12.5h4l2.5-5.5 5 11 2.5-5.5h4" />,
};

export function MenuIcon({ name }: { name: MenuKey }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SHAPES[name]}
    </svg>
  );
}
