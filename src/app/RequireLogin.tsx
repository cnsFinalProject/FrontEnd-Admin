// 로그인 확인 · 주인: 진성민
// 로그인 정보가 없거나 refresh 기한(로그인한 때부터 8시간)이 지났으면 로그인 화면으로 보낸다.
// 기한이 지난 경우는 01c 「로그인 시간이 끝났어요」로 연다. 권한(401, 403) 판정은 서버가 한다(AGENTS.md 3).
import { useEffect, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { LOGIN_PATH } from '../domain/menu.ts';
import { endSession, isRefreshExpired } from '../lib/session.ts';
import { useSession } from '../lib/useSession.ts';

export function RequireLogin({ children }: { children: ReactNode }) {
  const session = useSession();
  const expired = session ? isRefreshExpired(session) : false;

  const until = session?.refreshTokenExpiresAt;

  // 화면을 그대로 열어 두어도 기한이 되면 끝낸다. 재발급해도 기한은 같다
  useEffect(() => {
    if (until === undefined) return;
    const timer = setTimeout(() => endSession('expired'), expired ? 0 : Date.parse(until) - Date.now());
    return () => clearTimeout(timer);
  }, [until, expired]);

  if (!session || expired) return <Navigate to={LOGIN_PATH} replace />;
  return children;
}
