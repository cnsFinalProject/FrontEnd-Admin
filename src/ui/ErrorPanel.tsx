// 불러오지 못함 판 · 주인: 진성민
// 피그마 「1219 ADMIN」 07 불러오지 못함(2277:6826). 화면마다 「○○을 불러오지 못했어요」와 이유, 다시 불러오기를 보인다.
// 결과가 0건인 것과 구분한다(F-ADM-02, docs/admin.md 「화면에서 구분해야 할 결과」). 요청 번호(traceId)가 있으면 작게 보인다.
import { isHeldEnter, isRepeatClick } from '../lib/repeatPress.ts';
import './ErrorPanel.css';

type Props = {
  title: string;
  /** 줄마다 한 문장 */
  lines: string[];
  actionLabel?: string;
  onAction?: () => void;
  /** 07 의 「결과가 0건인 것과는 달라요」. null 이면 보이지 않는다 */
  note?: string | null;
  traceId?: string;
};

export function ErrorPanel({ title, lines, actionLabel = '다시 불러오기', onAction, note = '결과가 0건인 것과는 달라요', traceId }: Props) {
  return (
    <section className="error-panel" role="alert">
      <span className="error-panel__icon" aria-hidden="true">
        !
      </span>
      <h2 className="error-panel__title">{title}</h2>
      <p className="error-panel__body">
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
      {onAction ? (
        <button
          type="button"
          className="error-panel__button"
          onClick={(event) => !isRepeatClick(event) && onAction()}
          onKeyDown={(event) => isHeldEnter(event) && event.preventDefault()}
        >
          {actionLabel}
        </button>
      ) : null}
      {note ? <p className="error-panel__note">{note}</p> : null}
      {traceId ? <p className="error-panel__trace">요청 번호 {traceId}</p> : null}
    </section>
  );
}
