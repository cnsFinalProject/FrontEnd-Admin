// 검색칸 · 주인: 진성민
// 피그마 「1219 ADMIN」 04 회원, 04d, 05 계약, 06 거래, 06b 의 같은 검색칸(높이 52, 오른쪽 찾기 버튼).
// 입력한 아이디나 번호가 주소에 붙지 않게 폼은 언제나 여기서 막고, 브라우저 자동 완성에도 남기지 않는다.
import { useEffect, useId, useRef, type FormEvent } from 'react';
import { isHeldEnter, isRepeatClick } from '../lib/repeatPress.ts';
import './SearchBox.css';

type Props = {
  /** 화면 읽기 프로그램이 읽는 이름 */
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** 빈 값처럼 보내기 전에 막은 이유 */
  error?: string | null;
  /** 화면이 열리면 바로 입력할 수 있게 */
  autoFocus?: boolean;
};

export function SearchBox({ label, placeholder, value, onChange, onSubmit, error = null, autoFocus = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    inputRef.current?.focus();
    onSubmit();
  }

  return (
    <form className="search-box" role="search" onSubmit={submit} onKeyDown={(event) => isHeldEnter(event) && event.preventDefault()} noValidate>
      <div className={`search-box__field${value ? ' has-value' : ''}${error ? ' is-error' : ''}`}>
        <svg className="search-box__icon" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="9" cy="9" r="6.2" />
          <path d="M13.7 13.7 17 17" />
        </svg>
        <input
          ref={inputRef}
          className="search-box__input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <button type="submit" className="search-box__button" onClick={(event) => isRepeatClick(event) && event.preventDefault()}>
          찾기
        </button>
      </div>
      {error ? (
        <p className="search-box__error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
