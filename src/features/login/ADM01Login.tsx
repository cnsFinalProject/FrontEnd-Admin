// 01 운영자 로그인 · 주인: 진성민
// 피그마 「1219 ADMIN」 01(2277:567), 01b 로그인 실패(2277:657), 01c 로그인 시간이 끝남(2277:749). 12.22 다3·바2 반영본.
// API-ADM-01 · F-ADM-01. 4.7.1 은 목업으로 화면 흐름까지, 실제 API 확인은 4.7.2(3.8.1 뒤).
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { login } from '../../api/auth.ts';
import { isApiError } from '../../api/client.ts';
import { EXPIRED_NOTICE, emptyInputNotice, loginErrorNotice, type LoginNotice } from '../../domain/loginMessage.ts';
import { HOME_PATH } from '../../domain/menu.ts';
import { peekEndReason, takeEndReason } from '../../lib/session.ts';
import { useSession } from '../../lib/useSession.ts';
import baroIcon from '../../assets/brand/baro_icon.png';
import wordmark from '../../assets/brand/wordmark.png';
import otterHi from '../../assets/otter/pose_hi.png';
import { RoleTable } from './RoleTable.tsx';
import './ADM01Login.css';

export function ADM01Login() {
  const session = useSession();
  const navigate = useNavigate();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const idRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  // 만료로 들어왔으면 01c 노랑 칸으로 시작한다. 그린 뒤 이유를 지워 새로 고치면 01 로 돌아간다
  const [notice, setNotice] = useState<LoginNotice | null>(() => (peekEndReason() === 'expired' ? EXPIRED_NOTICE : null));
  useEffect(() => {
    takeEndReason();
  }, []);

  if (session) return <Navigate to={HOME_PATH} replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const empty = emptyInputNotice(loginId, password);
    if (empty) {
      setNotice(empty);
      (empty.field === 'loginId' ? idRef : passwordRef).current?.focus();
      return;
    }
    setPending(true);
    setNotice(null);
    try {
      await login(loginId, password);
      navigate(HOME_PATH, { replace: true });
    } catch (error) {
      // 01b: 비밀번호 칸을 비우고 다시 입력하게 한다
      setPassword('');
      setNotice(isApiError(error) ? loginErrorNotice(error) : loginErrorNotice({ code: 'UNKNOWN', message: '', status: 0 }));
      passwordRef.current?.focus();
    } finally {
      setPending(false);
    }
  }

  /** 고치기 시작한 칸의 오류 안내는 지운다 */
  function clearNotice(field: LoginNotice['field']) {
    setNotice((now) => (now?.field === field ? null : now));
  }

  const fieldError = notice?.tone === 'red' ? notice.field : undefined;

  return (
    <div className="login">
      <header className="login__brand">
        <img src={baroIcon} alt="" width={52} height={52} className="login__icon" />
        <img src={wordmark} alt="바로바로" height={30} className="login__wordmark" />
        <span className="login__pill">운영자</span>
      </header>

      <main className="login__main">
        <section className="login__left" aria-label="계정 권한">
          <img src={otterHi} alt="" className="login__otter" width={400} height={479} />
          <RoleTable />
        </section>

        <section className="login__right">
          <h1 className="login__title">운영자 로그인</h1>
          <form className="login__card" onSubmit={onSubmit} noValidate>
            <label className="login__label" htmlFor="login-id">
              아이디
            </label>
            <input
              id="login-id"
              ref={idRef}
              className={`login__input${fieldError === 'loginId' ? ' is-error' : ''}`}
              value={loginId}
              onChange={(e) => {
                setLoginId(e.target.value);
                clearNotice('loginId');
              }}
              placeholder="아이디를 입력해 주세요"
              autoComplete="username"
              autoFocus
              aria-invalid={fieldError === 'loginId'}
              aria-describedby={notice ? 'login-notice' : undefined}
            />
            <label className="login__label" htmlFor="login-password">
              비밀번호
            </label>
            <input
              id="login-password"
              ref={passwordRef}
              type="password"
              className={`login__input${fieldError === 'password' ? ' is-error' : ''}`}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearNotice('password');
              }}
              placeholder="비밀번호를 입력해 주세요"
              autoComplete="current-password"
              aria-invalid={fieldError === 'password'}
              aria-describedby={notice ? 'login-notice' : undefined}
            />
            {notice ? (
              <p id="login-notice" className={`login__notice is-${notice.tone}`} role="alert">
                <strong>{notice.title}</strong>
                {notice.detail ? <span>{notice.detail}</span> : null}
              </p>
            ) : null}
            <button type="submit" className="login__button" disabled={pending}>
              {pending ? '확인하는 중' : '로그인'}
            </button>
            <p className="login__hint">미리 등록된 운영자 계정을 사용하세요</p>
          </form>
        </section>
      </main>

      <footer className="login__bar">로그인은 8시간 유지됩니다.</footer>
    </div>
  );
}
