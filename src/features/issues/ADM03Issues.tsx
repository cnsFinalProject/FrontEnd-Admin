// 03 이상 건, 03b 다른 역할, 03j 없음, 재반환 03c~03i · 주인: 진성민
// 피그마 「1219 ADMIN」 03~03j. F-ADM-06, F-TR-23, API-ADM-06, API-ADM-13.
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useState, useSyncExternalStore } from 'react';
import { getIssues } from '../../api/issues.ts';
import otter from '../../assets/otter/pose_mag.png';
import { ISSUE_KINDS } from '../../domain/issue.ts';
import { countOfKind, type IssueListView } from '../../domain/issueList.ts';
import { pageErrorView } from '../../domain/pageError.ts';
import { clock } from '../../lib/koreanTime.ts';
import { LIVE_QUERY } from '../../lib/liveQuery.ts';
import { confirmReturns, getReturnRequests, markReturnSeen, startListRead, subscribeReturnRequests, type ReturnRequests } from '../../lib/returnRequests.ts';
import { useSession } from '../../lib/useSession.ts';
import type { ApiError } from '../../types/index.ts';
import type { Issue, IssueKind } from '../../types/operations.ts';
import { ErrorPanel } from '../../ui/ErrorPanel.tsx';
import { Screen } from '../layout/Screen.tsx';
import { IssueGuide } from './IssueGuide.tsx';
import { IssueTable } from './IssueTable.tsx';
import { ReturnDialog } from './ReturnDialog.tsx';
import './issues.css';

const KINDS = Object.keys(ISSUE_KINDS) as IssueKind[];
const SOURCE_NAMES = { trade: '송금', document: '문서' } as const;

/** read = 이 목록을 읽은 순서, stillHeld = 재반환했는데 이 목록에 그대로 남은 건 */
type IssuesData = IssueListView & { read: number; stillHeld: Issue | null };

async function readIssues(): Promise<IssuesData> {
  const read = startListRead();
  const view = await getIssues();
  return { ...view, read, stillHeld: confirmReturns(view, read) };
}

export function ADM03Issues() {
  const query = useQuery<IssuesData, ApiError>({ queryKey: ['issues'], queryFn: readIssues, ...LIVE_QUERY });
  const requests = useSyncExternalStore(subscribeReturnRequests, getReturnRequests);
  const [asking, setAsking] = useState<Issue | null>(null);
  /** 03e 를 닫은 목록 */
  const [closedRead, setClosedRead] = useState(0);
  const { data, refetch } = query;

  // 다른 화면에 있는 동안 온 결과도 돌아오면 보인다. 확인하기 전에는 버튼이 열리지 않는다
  const unseen = [...requests.values()].find((request) => request.state !== 'sending' && request.seenAt === null);
  const held = data?.stillHeld && data.read !== closedRead ? data.stillHeld : null;
  const issue = asking ?? unseen?.issue ?? held;
  const request = issue ? requests.get(issue.targetId) : undefined;

  function reload() {
    if (issue) markReturnSeen(issue.targetId);
    setAsking(null);
    void refetch();
  }

  return (
    <>
      <IssuesScreen query={query} requests={requests} onRetry={setAsking} />
      {issue ? (
        <ReturnDialog
          key={`${issue.targetId}-${issue === held ? 'held' : 'ask'}`}
          issue={issue}
          state={request?.state ?? (issue === held ? 'still-held' : null)}
          onClose={() => (issue === held && data ? setClosedRead(data.read) : setAsking(null))}
          onReload={reload}
        />
      ) : null}
    </>
  );
}

type ScreenProps = { query: UseQueryResult<IssuesData, ApiError>; requests: ReturnRequests; onRetry: (issue: Issue) => void };

function IssuesScreen({ query: { data, error, isFetching, refetch }, requests, onRetry }: ScreenProps) {
  const role = useSession()?.operator.role;
  const [kind, setKind] = useState<IssueKind | null>(null);

  if (error) {
    const view = pageErrorView(error, { object: '이상 건을', service: '관리자 서비스' });
    return (
      <Screen title="이상 건" sub="결과를 보여 주지 못하고 있어요">
        <ErrorPanel title={view.title} lines={view.lines} note={view.note} traceId={error.traceId} onAction={view.action ? () => void refetch() : undefined} />
      </Screen>
    );
  }

  if (data?.total === 0) {
    return (
      <Screen title={<Title total={0} />} sub="모두 불러왔고, 확인할 건이 없어요">
        <section className="issues-none">
          <h2>지금 볼 이상 건이 없어요</h2>
          <p>송금과 문서를 모두 확인했어요.</p>
          <small>{clock(data.asOf)}에 불러옴</small>
          <img src={otter} alt="" width={360} height={360} />
        </section>
      </Screen>
    );
  }

  const shown = data?.issues.filter((issue) => kind === null || issue.issueKind === kind);
  return (
    <Screen
      title={<Title total={data?.total ?? null} />}
      sub={
        data ? (
          <>
            오래된 것부터 보여요. <strong>끝나면 목록에서 빠져요</strong>
          </>
        ) : (
          <span role="status">이상 건을 불러오고 있어요</span>
        )
      }
    >
      <div className="issues" aria-busy={!data || isFetching}>
        <div className="issues__main">
          <div className="issues__filters" role="group" aria-label="종류로 걸러보기">
            <Chip on={kind === null} onClick={() => setKind(null)} tone="all">
              전체{data && data.total !== null ? ` ${data.total}` : ''}
            </Chip>
            {KINDS.map((key) => {
              const count = data ? countOfKind(data, key) : undefined;
              return (
                <Chip key={key} on={kind === key} onClick={() => setKind(key)} tone={ISSUE_KINDS[key].tone}>
                  {ISSUE_KINDS[key].label}
                  {count === undefined ? '' : count === null ? ' 못 불러옴' : ` ${count}`}
                </Chip>
              );
            })}
            <span className="issues__order">오래된 순</span>
          </div>
          {data && data.total === null ? (
            <PartialNotice view={data} busy={isFetching} onReload={() => void refetch()} />
          ) : null}
          <IssueTable
            issues={shown}
            asOf={data?.asOf}
            role={role}
            busy={isFetching}
            emptyText={data ? emptyText(data, kind) : ''}
            requests={requests}
            onRetry={onRetry}
          />
        </div>
        <IssueGuide view={data} />
      </div>
    </Screen>
  );
}

function Title({ total }: { total: number | null }) {
  return total === null ? '이상 건' : (
    <>
      이상 건 <em>{total.toLocaleString('ko-KR')}건</em>
    </>
  );
}

/** 걸러서 0건일 때. 못 받은 종류를 「없어요」라고 하지 않는다 */
function emptyText(view: IssueListView, kind: IssueKind | null): string {
  if (kind === null || countOfKind(view, kind) === null || view.missing > 0) return '불러오지 못한 건이 있어 0건인지 알 수 없어요';
  return `${ISSUE_KINDS[kind].label} 건이 없어요`;
}

function PartialNotice({ view, busy, onReload }: { view: IssueListView; busy: boolean; onReload: () => void }) {
  const names = view.sourcesDown.map((name) => SOURCE_NAMES[name]).join(', ');
  return (
    <div className="issues-partial" role="status">
      <p>
        <strong>{names ? `${names} 서비스가 답하지 않아 일부만 보여요` : `${view.missing}건을 읽지 못해 일부만 보여요`}</strong>
        <span>빠진 건이 0건이라는 뜻이 아니에요</span>
      </p>
      <button type="button" onClick={onReload} disabled={busy}>
        다시 불러오기
      </button>
    </div>
  );
}

function Chip({ on, tone, onClick, children }: { on: boolean; tone: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`issue-chip is-${tone}${on ? ' is-on' : ''}`} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}
