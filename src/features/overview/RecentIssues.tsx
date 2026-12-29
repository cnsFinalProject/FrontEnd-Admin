// 지금 볼 이상 건 · 주인: 진성민
// 받은 이상 건을 오래된 순으로 다섯 건까지 보인다. 전체 건수는 이 목록 길이가 아니라 issueTotalCount 다(API-ADM-02).
import { Link } from 'react-router';
import type { DashboardView } from '../../domain/dashboard.ts';
import { ISSUE_KINDS, issueNumber, issueSubject, kindNames, noneText, NOT_COLLECTED_TEXT } from '../../domain/issue.ts';
import { orEmpty } from '../../lib/format.ts';
import { elapsedText } from '../../lib/koreanTime.ts';
import { Skeleton } from '../../ui/Panel.tsx';

const SHOWN = 5;
const SOURCE_NAMES = { trade: '송금', document: '문서' } as const;

export function RecentIssues({ data }: { data: DashboardView | undefined }) {
  const down = data?.issueSourcesDown ?? [];
  const list = data?.issues?.slice(0, SHOWN) ?? [];
  const waiting = data?.issueUncollected ?? [];
  return (
    <section className="recent" aria-labelledby="recent-title">
      <div className="recent__head">
        <div>
          <h2 id="recent-title">지금 볼 이상 건</h2>
          <p>오래된 순</p>
        </div>
        {data?.issueCounts ? (
          <p className={`recent__total${data.issueCounts.total === 0 ? ' is-zero' : ''}`}>
            {data.issueCounts.total.toLocaleString('ko-KR')}
            <span>건</span>
          </p>
        ) : null}
      </div>
      {data ? (
        <>
          {down.length > 0 || data.issues === null || !data.issueCounts ? (
            <p className="missing-note">
              <strong>{down.length > 0 ? `${down.map((name) => SOURCE_NAMES[name]).join(', ')} 이상 건을 못 불러옴` : '이상 건을 모두 불러오지 못함'}</strong>
              <span>0건이라는 뜻이 아니에요</span>
            </p>
          ) : null}
          {data.issueCounts?.total === 0 ? <p className="recent__none">{waiting.length === 0 ? '지금 볼 이상 건이 없어요' : noneText((key) => !waiting.includes(key))}</p> : null}
          <ul className="recent__list">
            {list.map((issue) => {
              const kind = ISSUE_KINDS[issue.issueKind];
              return (
                <li key={issue.issueId} className={`is-${kind.tone}`}>
                  <strong>{kind.label}</strong>
                  <strong>{elapsedText(issue.elapsedSeconds)}</strong>
                  <span>{orEmpty(issueNumber(issue))}</span>
                  <span>{issueSubject(issue)}</span>
                </li>
              );
            })}
          </ul>
          {waiting.length > 0 ? (
            <p className="recent__waiting">
              {kindNames((key) => waiting.includes(key))} 건은 {NOT_COLLECTED_TEXT}
            </p>
          ) : null}
        </>
      ) : (
        <ul className="recent__list" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i} className="is-loading">
              <Skeleton width={110} height={14} />
              <Skeleton width={150} height={12} />
            </li>
          ))}
        </ul>
      )}
      <Link className="recent__all" to="/issues">
        이상 건 모두 보기
      </Link>
    </section>
  );
}
