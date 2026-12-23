// 관리자 화면 틀 · 주인: 진성민
// 피그마 「1219 ADMIN」 02 운영 현황(2277:844) 실측: 왼쪽 메뉴 92px(메뉴 6개), 위쪽 오른쪽에 이름과 역할 알약, 로그아웃.
// 1차는 세 역할이 같은 메뉴를 본다(확정 7). 이름과 역할은 로그인 응답(API-ADM-01 operator)에서 온다(확정 21).
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { logout } from '../../api/auth.ts';
import { LOGIN_PATH, MENU, menuForPath } from '../../domain/menu.ts';
import { useSession } from '../../lib/useSession.ts';
import { MenuIcon } from '../../ui/Icon.tsx';
import baroIcon from '../../assets/brand/baro_icon.png';
import './AdminLayout.css';

export function AdminLayout() {
  const session = useSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [leaving, setLeaving] = useState(false);
  const current = menuForPath(pathname);

  async function onLogout() {
    setLeaving(true);
    await logout();
    navigate(LOGIN_PATH, { replace: true });
  }

  return (
    <div className="admin">
      <nav className="admin-nav" aria-label="관리자 메뉴">
        <img className="admin-nav__logo" src={baroIcon} alt="바로바로 운영자" width={46} height={46} />
        <ul className="admin-nav__list">
          {MENU.map((item) => (
            <li key={item.key}>
              <NavLink to={item.path} className={({ isActive }) => `admin-nav__item${isActive ? ' is-active' : ''}`}>
                <MenuIcon name={item.key} />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="admin-main">
        <header className="admin-head">
          <h1 className="admin-head__title">{current?.label ?? '바로바로 운영자'}</h1>
          {session ? (
            <div className="admin-user">
              <span className="admin-user__name">{session.operator.name}</span>
              <span className="admin-user__role">{session.operator.role}</span>
              <span className="admin-user__divider" aria-hidden="true" />
              <button type="button" className="admin-user__logout" onClick={onLogout} disabled={leaving}>
                로그아웃
              </button>
            </div>
          ) : null}
        </header>
        <main className="admin-body">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
