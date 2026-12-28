// 화면 위쪽과 본문 · 주인: 진성민
// 피그마 「1219 ADMIN」 02~08 공통: 제목과 설명 한 줄, 상세면 위에 길(회원 / 회원 상세)과 상태 알약, 오른쪽에 이름과 역할, 로그아웃.
// 이름과 역할은 로그인 응답(API-ADM-01 operator)에서 온다(확정 21).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { logout } from '../../api/auth.ts';
import { LOGIN_PATH } from '../../domain/menu.ts';
import { useSession } from '../../lib/useSession.ts';

type Props = {
  title: ReactNode;
  sub?: ReactNode;
  /** 상세 화면의 길. 앞쪽 이름을 누르면 onBack */
  crumb?: { parent: string; current: string; onBack: () => void };
  /** 제목 옆 상태 알약 */
  badge?: ReactNode;
  /** 조회 기록이 남는 화면이면 「조회 기록 중」을 보인다(F-ADM-07) */
  recording?: boolean;
  /** 화면이 바뀐 것을 키보드와 화면 읽기 프로그램이 알 수 있게 제목으로 초점을 옮긴다. 횟수를 주면 1부터, 바뀔 때마다 옮긴다 */
  focusTitle?: boolean | number;
  children: ReactNode;
};

export function Screen({ title, sub, crumb, badge, recording = false, focusTitle = false, children }: Props) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) titleRef.current?.focus();
  }, [focusTitle]);

  return (
    <>
      <header className={`admin-head${crumb ? ' has-crumb' : ''}`}>
        <div className="admin-head__left">
          {crumb ? (
            <nav className="admin-head__crumb" aria-label="지금 위치">
              <button type="button" onClick={crumb.onBack}>
                {crumb.parent}
              </button>
              <span aria-hidden="true">/</span>
              <strong aria-current="page">{crumb.current}</strong>
            </nav>
          ) : null}
          <div className="admin-head__row">
            <h1 className="admin-head__title" ref={titleRef} tabIndex={focusTitle ? -1 : undefined}>
              {title}
            </h1>
            {badge}
          </div>
          {sub ? <p className="admin-head__sub">{sub}</p> : null}
        </div>
        <div className="admin-head__right">
          <OperatorBox />
          {recording ? <p className="admin-head__recording">조회 기록 중</p> : null}
        </div>
      </header>
      <main className="admin-body">{children}</main>
    </>
  );
}

function OperatorBox() {
  const session = useSession();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);

  async function onLogout() {
    setLeaving(true);
    await logout();
    navigate(LOGIN_PATH, { replace: true });
  }

  if (!session) return null;
  return (
    <div className="admin-user">
      <span className="admin-user__name">{session.operator.name}</span>
      <span className="admin-user__role">{session.operator.role}</span>
      <span className="admin-user__divider" aria-hidden="true" />
      <button type="button" className="admin-user__logout" onClick={onLogout} disabled={leaving}>
        로그아웃
      </button>
    </div>
  );
}
