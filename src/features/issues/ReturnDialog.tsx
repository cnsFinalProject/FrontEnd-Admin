// 재반환 창(03c)과 결과 창(03d~03i) · 주인: 진성민
// 이유를 적어야 누를 수 있고, 답이 올 때까지 다시 누르거나 닫을 수 없다. 저절로 다시 보내지 않는다.
import { useLayoutEffect, useRef, useState } from 'react';
import { issueNumber, issueSubject } from '../../domain/issue.ts';
import { OUTCOMES, readReason, REASON_MAX, type RetryOutcome } from '../../domain/returnRetry.ts';
import { orEmpty } from '../../lib/format.ts';
import { isRepeatClick } from '../../lib/repeatPress.ts';
import { sendReturn, type ReturnRequest } from '../../lib/returnRequests.ts';
import type { Issue } from '../../types/operations.ts';

type Props = {
  issue: Issue;
  /** 보낸 뒤의 상태(lib/returnRequests.ts). 03e 는 still-held, 아직 보내지 않았으면 null */
  state: ReturnRequest['state'] | 'still-held' | null;
  /** sent = 한 번이라도 보냈거나 결과를 보고 닫음. 보내기 전에 취소했으면 false 이고 초점은 누른 버튼으로 돌아간다 */
  onClose: (sent: boolean) => void;
  /** 결과를 확인하러 목록을 새로 본다 */
  onReload: () => void;
};

export function ReturnDialog({ issue, state, onClose, onReload }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [text, setText] = useState('');
  /** 이번 요청이 실행되지 않은 답 */
  const [refused, setRefused] = useState<RetryOutcome | null>(null);
  /** 이 창에서 보낸 적이 있음. 「다시 하기」로 refused 를 지워도 남는다 */
  const [sent, setSent] = useState(false);
  const reason = readReason(text);
  const sending = state === 'sending';
  const outcome = sending ? null : (state ?? refused);

  // 닫을 때 close 를 불러야 초점이 누른 버튼으로 돌아간다
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  // 버튼이 잠기면 초점이 창 밖으로 빠지므로 제목으로 옮긴다
  useLayoutEffect(() => {
    if (sending || outcome) titleRef.current?.focus();
  }, [sending, outcome]);

  // 크롬은 Esc 를 두 번 누르면 cancel 을 막아도 창을 닫는다. 초점이 어디에 있든 키부터 막는다
  useLayoutEffect(() => {
    if (!sending) return;
    const block = (event: KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', block, { capture: true });
    return () => document.removeEventListener('keydown', block, { capture: true });
  }, [sending]);

  async function submit() {
    if (sending || !reason) return;
    setSent(true);
    const result = await sendReturn(issue, reason);
    if (result && result !== 'accepted' && result !== 'unknown') setRefused(result);
  }

  function leave() {
    if (sending) return;
    const action = outcome && OUTCOMES[outcome].action;
    if (action === 'reload' || action === 'check') onReload();
    else onClose(sent || outcome !== null);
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
      // 키가 아닌 다른 길로 브라우저가 닫은 때. 답을 기다리는 중이면 다시 연다
      onClose={() => {
        if (ref.current?.open) return;
        if (sending) ref.current?.showModal();
        else leave();
      }}
    >
      {outcome ? (
        <Result outcome={outcome} titleRef={titleRef} onLeave={leave} onAgain={() => setRefused(null)} />
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <p className="return-dialog__eyebrow">재반환</p>
          <h2 id="return-dialog-title" ref={titleRef} tabIndex={-1}>
            보낸 사람에게 다시 돌려줄까요?
          </h2>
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
        {view.action === 'retry' || view.action === 'check' ? (
          <>
            <button type="button" className="is-quiet" onClick={onLeave}>
              {view.action === 'check' ? '목록 새로 보기' : '닫기'}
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
