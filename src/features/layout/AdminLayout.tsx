// 관리자 화면 틀 · 주인: 진성민
// 피그마 「1219 ADMIN」 02 운영 현황(2277:844) 실측: 왼쪽 메뉴 92px(메뉴 6개). 위쪽 제목과 이름, 역할, 로그아웃은 화면마다 Screen.tsx 가 그린다.
// 1차는 세 역할이 같은 메뉴를 본다(확정 7).
import { NavLink, Outlet } from 'react-router';
import { MENU } from '../../domain/menu.ts';
import { MenuIcon } from '../../ui/Icon.tsx';
import baroIcon from '../../assets/brand/baro_icon.png';
import './AdminLayout.css';

export function AdminLayout() {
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
        <Outlet />
      </div>
    </div>
  );
}
