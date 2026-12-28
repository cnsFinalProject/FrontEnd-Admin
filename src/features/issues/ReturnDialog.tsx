// 재반환 창(03c)과 결과 창(03d~03i) · 주인: 진성민
// 이유를 적어야 누를 수 있고, 답이 올 때까지 다시 누르거나 닫을 수 없다. 저절로 다시 보내지 않는다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isApiError } from '../../api/client.ts';
import { retryReturn } from '../../api/issues.ts';
import { issueNumber, issueSubject } from '../../domain/issue.ts';
import { OUTCOMES, readReason, REASON_MAX, retryOutcome, type RetryOutcome } from '../../domain/returnRetry.ts';
import { orEmpty } from '../../lib/format.ts';
import { isRepeatClick } from '../../lib/repeatPress.ts';
import type { Issue } from '../../types/operations.ts';

type Props = {
  issue: Issue;
  /** 처음부터 결과를 보일 때(03e) */
  start?: RetryOutcome;
  onClose: () => void;
  /** 결과를 확인하러 목록을 새로 본다 */
  onReload: (outcome: RetryOutcome) => void;
};

export function ReturnDialog({ issue, start, onClose, onReload }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** 화면이 다시 그려지기 전에 온 두 번째 누름도 막는다 */
  const locked = useRef(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState('');
  const [outcome, setOutcome] = useState<RetryOutcome | null>(start ?? null);
  const reason = readReason(text);

  // 닫을 때 close 를 불러야 초점이 누른 버튼으로 돌아간다
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (outcome) titleRef.current?.focus();
  }, [outcome]);

  async function submit() {
    if (locked.current || !reason) return;
    locked.current = true;
    setSending(true);
    try {
      await retryReturn(issue.targetId, reason);
      setOutcome('accepted');
    } catch (error) {
      setOutcome(isApiError(error) ? retryOutcome(error) : 'unknown');
    } finally {
      locked.current = false;
      setSending(false);
    }
  }

  function leave() {
    if (locked.current) return;
    if (outcome && OUTCOMES[outcome].action === 'reload') onReload(outcome);
    else onClose();
  }

  return (
    <dialog
      ref={ref}
      className="return-dialog"
      aria-labelledby="return-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      // 크롬은 Esc 를 두 번 누르면 cancel 을 막아도 닫는다. 답을 기다리는 동안은 키부터 막는다
      onKeyDown={(event) => event.key === 'Escape' && sending && event.preventDefault()}
    >
      {outcome ? (
        <Result outcome={outcome} titleRef={titleRef} onLeave={leave} onAgain={() => setOutcome(null)} />
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <p className="return-dialog__eyebrow">재반환</p>
          <h2 id="return-dialog-title">보낸 사람에게 다시 돌려줄까요?</h2>
          <dl className="return-dialog__info">
            <dt>요청번호</dt>
            <dd>{orEmpty(issueNumber(issue))}</dd>
            <dt>구분</dt>
            <dd>{issueSubject(issue)}</dd>
            <dt>받는 계좌</dt>
            <dd>보낸 사람의 지금 주계좌</dd>
          </dl>
          <label className="return-dialog__label" htmlFor="return-reason">
            이유 <em>필수</em>
          </label>
          <div className="return-dialog__field">
            <textarea id="return-reason" value={text} maxLength={REASON_MAX} readOnly={sending} required autoFocus onChange={(event) => setText(event.target.value)} />
            <span>
              {text.length} / {REASON_MAX}
            </span>
          </div>
          <p className="return-dialog__warn">
            보낸 사람이 계좌 정지를 풀거나 주계좌를 바꾸기
            <br />
            전이면 또 거절될 수 있어요.
          </p>
          <p className="return-dialog__note">누가 왜 눌렀는지 먼저 기록에 남아요</p>
          <div className="return-dialog__buttons">
            <button type="button" className="is-quiet" onClick={leave} disabled={sending}>
              취소
            </button>
            <button type="submit" disabled={sending || !reason} onClick={(event) => isRepeatClick(event) && event.preventDefault()}>
              {sending ? '보내는 중' : '재반환'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

function Result({ outcome, titleRef, onLeave, onAgain }: { outcome: RetryOutcome; titleRef: React.RefObject<HTMLHeadingElement | null>; onLeave: () => void; onAgain: () => void }) {
  const view = OUTCOMES[outcome];
  return (
    <div className={`return-dialog__result is-${view.tone}`}>
      <span className="return-dialog__icon" aria-hidden="true">
        {view.mark}
      </span>
      <h2 id="return-dialog-title" ref={titleRef} tabIndex={-1}>
        {view.title}
      </h2>
      <p className="return-dialog__lines" role="status">
        {view.lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
      <div className="return-dialog__buttons">
        {view.action === 'retry' ? (
          <>
            <button type="button" className="is-quiet" onClick={onLeave}>
              닫기
            </button>
            <button type="button" onClick={onAgain}>
              다시 하기
            </button>
          </>
        ) : (
          <button type="button" onClick={onLeave}>
            {view.action === 'reload' ? '목록 새로 보기' : '확인'}
          </button>
        )}
      </div>
    </div>
  );
}
