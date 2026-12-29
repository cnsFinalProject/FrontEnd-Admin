// 이상 건 오른쪽 판: 지연과 실패 건수, 종류별 설명 · 주인: 진성민
// 어떤 때 목록에 들어오는지는 F-ADM-06, 확정 42 를 따른다.
import { ISSUE_KINDS, isGroupUncollected, NOT_COLLECTED_TEXT } from '../../domain/issue.ts';
import { countOfGroup, isZeroUnknown, type IssueListView } from '../../domain/issueList.ts';
import type { IssueKind } from '../../types/operations.ts';
import { Skeleton } from '../../ui/Panel.tsx';

const GUIDES: { kind: IssueKind; when: string; text: string }[] = [
  { kind: 'DELAYED', when: '30분 넘으면', text: '은행 답이 없는 송금이에요. 실패가 아니고 1분마다 저절로 확인해요.' },
  { kind: 'RETURN_HELD', when: '바로', text: '돌려주기까지 거절돼 멈췄어요. 재반환해도 또 거절될 수 있어요.' },
  { kind: 'BANK_MAINTENANCE_WAIT', when: '바로', text: '받는 은행이 점검이라 기다려요. 은행이 열리면 저절로 보내요.' },
  { kind: 'DOCUMENT_FAILED', when: '3번 실패하면', text: '차용증, 영수증, 완납 확인서, 증명서를 만들지 못했어요.' },
];

export function IssueGuide({ view }: { view: IssueListView | undefined }) {
  return (
    <aside className="issue-guide" aria-labelledby="issue-guide-title">
      <h2 id="issue-guide-title">건수</h2>
      <dl className="issue-guide__counts">
        <Count label="지연" tone="blue" group="delayed" view={view} />
        <Count label="실패" tone="red" group="failed" view={view} />
      </dl>
      <ul className="issue-guide__list">
        {GUIDES.map(({ kind, when, text }) => (
          <li key={kind} className={`is-${ISSUE_KINDS[kind].tone}`}>
            <strong>{ISSUE_KINDS[kind].label}</strong>
            <em>{view?.uncollected.includes(kind) ? NOT_COLLECTED_TEXT : when}</em>
            <p>{text}</p>
          </li>
        ))}
      </ul>
      <p className="issue-guide__legend">
        <strong>지연</strong> 확인 중, 은행 점검 대기
      </p>
      <p className="issue-guide__legend">
        <strong>실패</strong> 반환 보류, 문서 PDF 실패
      </p>
    </aside>
  );
}

function Count({ label, tone, group, view }: { label: string; tone: 'blue' | 'red'; group: 'delayed' | 'failed'; view: IssueListView | undefined }) {
  const value = view && countOfGroup(view, group);
  return (
    <div className={`is-${tone}`}>
      <dt>{label}</dt>
      {value === undefined ? (
        <dd>
          <Skeleton width={40} height={22} />
        </dd>
      ) : value === 0 && view && isGroupUncollected(view.uncollected, group) ? (
        <dd className="is-uncollected">{NOT_COLLECTED_TEXT}</dd>
      ) : value === 0 && view && isZeroUnknown(view) ? (
        <dd className="is-missing">알 수 없음</dd>
      ) : (
        <dd className={value === null ? 'is-missing' : undefined}>{value === null ? '못 불러옴' : value.toLocaleString('ko-KR')}</dd>
      )}
    </div>
  );
}
