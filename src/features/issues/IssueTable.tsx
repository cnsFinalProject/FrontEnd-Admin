// 이상 건 표 · 주인: 진성민
// 번호를 누르면 송금은 거래, 문서는 계약 화면으로 간다. 번호는 주소에 남기지 않고 이동 상태로만 넘긴다.
import { useNavigate } from 'react-router';
import { ISSUE_KINDS, issueNumber, issueSubject } from '../../domain/issue.ts';
import { canRetryReturn } from '../../domain/returnRetry.ts';
import { EMPTY } from '../../lib/format.ts';
import { clock, elapsedText, sinceText } from '../../lib/koreanTime.ts';
import { isRepeatClick } from '../../lib/repeatPress.ts';
import { handOff } from '../../lib/requestHandoff.ts';
import type { ReturnRequest, ReturnRequests } from '../../lib/returnRequests.ts';
import type { OperatorRole } from '../../types/index.ts';
import type { Issue, IssueKind } from '../../types/operations.ts';
import { Skeleton } from '../../ui/Panel.tsx';

/** 받은 이유가 빈 글일 때의 기본 글(피그마 03) */
const REASONS: Record<IssueKind, string> = {
  DELAYED: '은행 답을 아직 못 받았어요',
  RETURN_HELD: '입금도 반환도 거절돼 돈이 약정계좌에 있어요',
  BANK_MAINTENANCE_WAIT: '받는 은행이 점검 중이에요',
  DOCUMENT_FAILED: '3번 다시 만들었지만 모두 실패했어요',
};

/** 처리 칸. 재반환 버튼이 없는 줄은 글만 보인다 */
const HANDLING: Record<IssueKind, string> = {
  DELAYED: '자동 확인 중',
  RETURN_HELD: 'ADMIN이 처리',
  BANK_MAINTENANCE_WAIT: '자동으로 보냄',
  DOCUMENT_FAILED: '담당자 확인',
};

/** 결과를 확인하기 전에는 버튼 대신 이 글을 보인다 */
const REQUESTED: Record<ReturnRequest['state'], string> = { sending: '재반환 보내는 중', accepted: '재반환 접수함', unknown: '접수됐는지 모름' };

type Props = {
  /** 불러오는 중이면 undefined */
  issues: Issue[] | undefined;
  asOf: string | undefined;
  role: OperatorRole | undefined;
  /** 새로 불러오는 동안 재반환을 누르지 못하게 한다 */
  busy: boolean;
  emptyText: string;
  /** 보냈는데 아직 결과를 확인하지 않은 재반환 */
  requests: ReturnRequests;
  onRetry: (issue: Issue) => void;
};

export function IssueTable({ issues, asOf, role, busy, emptyText, requests, onRetry }: Props) {
  return (
    <section className="issue-panel" aria-label="이상 건 목록">
      <table className="issue-table">
        <thead>
          <tr>
            {['종류', '번호', '지난 시간', '이유', '처리'].map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {issues === undefined
            ? [0, 1, 2, 3, 4].map((i) => (
                <tr key={i} className="is-loading" aria-hidden="true">
                  {[100, 110, 80, 150, 70].map((width, cell) => (
                    <td key={cell}>
                      <Skeleton width={width} height={16} />
                    </td>
                  ))}
                </tr>
              ))
            : issues.map((issue) => (
                <Row key={issue.issueId} issue={issue} asOf={asOf ?? ''} busy={busy} canRetry={canRetryReturn(role, issue)} request={requests.get(issue.targetId)} onRetry={onRetry} />
              ))}
          {issues?.length === 0 ? (
            <tr className="issue-table__none">
              <td colSpan={5}>{emptyText}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <div className="issue-panel__foot">
        <strong>번호를 누르면 거래나 계약 화면으로 가요</strong>
        {asOf ? <span>{clock(asOf)}에 불러옴</span> : null}
      </div>
    </section>
  );
}

function Row({ issue, asOf, busy, canRetry, request, onRetry }: { issue: Issue; asOf: string; busy: boolean; canRetry: boolean; request: ReturnRequest | undefined; onRetry: (issue: Issue) => void }) {
  const kind = ISSUE_KINDS[issue.issueKind];
  return (
    <tr className={`is-${kind.tone}`}>
      <td>
        <strong className="issue-table__kind">{kind.label}</strong>
        <span className="issue-table__subject">{issueSubject(issue)}</span>
      </td>
      <td>
        <NumberLink issue={issue} />
      </td>
      <td>
        <strong className="issue-table__elapsed">{elapsedText(issue.elapsedSeconds)}</strong>
        <span className="issue-table__since">{sinceText(issue.since, asOf)}</span>
      </td>
      <td className="issue-table__reason">{issue.reason.trim() || REASONS[issue.issueKind]}</td>
      <td className="issue-table__handling">
        {canRetry && request ? (
          <span role="status">{REQUESTED[request.state]}</span>
        ) : canRetry ? (
          <button type="button" className="issue-table__retry" disabled={busy} onClick={() => onRetry(issue)}>
            재반환
          </button>
        ) : (
          HANDLING[issue.issueKind]
        )}
      </td>
    </tr>
  );
}

/** 번호를 눌러 거래나 계약 상세로 간다. 링크로 두면 새 탭으로 열 때 번호를 넘기지 못해 버튼이다 */
function NumberLink({ issue }: { issue: Issue }) {
  const navigate = useNavigate();
  const number = issueNumber(issue);
  if (!number) return <>{EMPTY}</>;
  const [path, value] = issue.type === 'DOCUMENT' ? ['/contracts', issue.contractId] : ['/transfers', number];
  if (value === null) return <>{number}</>;
  return (
    <button type="button" className="issue-table__no" onClick={(event) => !isRepeatClick(event) && navigate(path, { state: handOff(String(value)) })}>
      {number}
    </button>
  );
}
