// 03 이상 건, 03b 다른 역할, 03j 없음, 재반환 03c~03i · 주인: 진성민
// 피그마 「1219 ADMIN」 03~03j. F-ADM-06, F-TR-23, API-ADM-06, API-ADM-13.
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useState, useSyncExternalStore } from 'react';
import otter from '../../assets/otter/pose_mag.png';
import { ISSUE_KINDS, kindNames, NOT_COLLECTED_TEXT } from '../../domain/issue.ts';
import { countOfKind, isZeroUnknown, type IssueListView } from '../../domain/issueList.ts';
import { pageErrorView } from '../../domain/pageError.ts';
import { clock } from '../../lib/koreanTime.ts';
import { LIVE_QUERY } from '../../lib/liveQuery.ts';
import { getReturnRequests, markReturnSeen, subscribeReturnRequests, unseenReturn, type ReturnRequests } from '../../lib/returnRequests.ts';
import { useSession } from '../../lib/useSession.ts';
import type { ApiError } from '../../types/index.ts';
import type { Issue, IssueKind } from '../../types/operations.ts';
import { ErrorPanel } from '../../ui/ErrorPanel.tsx';
import { Screen } from '../layout/Screen.tsx';
import { IssueGuide } from './IssueGuide.tsx';
import { IssueTable } from './IssueTable.tsx';
import { readIssues, type IssuesData } from './readIssues.ts';
import { ReturnDialog } from './ReturnDialog.tsx';
import './issues.css';

const KINDS = Object.keys(ISSUE_KINDS) as IssueKind[];
const SOURCE_NAMES = { trade: '송금', document: '문서' } as const;

export function ADM03Issues() {
  const query = useQuery<IssuesData, ApiError>({ queryKey: ['issues'], queryFn: readIssues, ...LIVE_QUERY });
  const requests = useSyncExternalStore(subscribeReturnRequests, getReturnRequests);
  const [asking, setAsking] = useState<Issue | null>(null);
  /** 03e 를 닫은 목록 */
  const [closedRead, setClosedRead] = useState(0);
  /** 「다시 불러오기」를 누르거나 재반환 결과 창을 닫은 횟수. 누른 버튼이나 그 줄이 사라져도 초점을 잃지 않게 제목으로 옮긴다 */
  const [reloads, setReloads] = useState(0);
  const { data, error, refetch } = query;

  // 다른 화면에 있는 동안 온 결과도 돌아오면 보인다. 확인하기 전에는 버튼이 열리지 않는다
  const unseen = unseenReturn(requests, data !== undefined || error !== null);
  const held = data?.stillHeld && data.read !== closedRead ? data.stillHeld : null;
  const issue = asking ?? unseen?.issue ?? held;
  const request = issue ? requests.get(issue.targetId) : undefined;

  function reload() {
    setReloads((n) => n + 1);
    void refetch();
  }

  function reloadAfterReturn() {
    if (issue) markReturnSeen(issue.targetId);
    setAsking(null);
    reload();
  }

  return (
    <>
      <IssuesScreen query={query} requests={requests} reloads={reloads} onReload={reload} onRetry={setAsking} />
      {issue ? (
        <ReturnDialog
          key={`${issue.targetId}-${issue === held ? 'held' : 'ask'}`}
          issue={issue}
          state={request?.state ?? (issue === held ? 'still-held' : null)}
          onClose={(sent) => {
            if (issue === held && data) setClosedRead(data.read);
            else setAsking(null);
            // 보내는 동안 줄의 버튼이 글로 바뀌었다 다시 생겨, 한 번 보낸 뒤에는 「다시 하기」 뒤 취소해도 초점이 돌아갈 곳이 없다
            if (sent) setReloads((n) => n + 1);
          }}
          onReload={reloadAfterReturn}
        />
      ) : null}
    </>
  );
}

type ScreenProps = {
  query: UseQueryResult<IssuesData, ApiError>;
  requests: ReturnRequests;
  reloads: number;
  onReload: () => void;
  onRetry: (issue: Issue) => void;
};

function IssuesScreen({ query: { data, error, isFetching }, requests, reloads, onReload, onRetry }: ScreenProps) {
  const role = useSession()?.operator.role;
  const [kind, setKind] = useState<IssueKind | null>(null);

  if (error) {
    const view = pageErrorView(error, { object: '이상 건을', service: '관리자 서비스' });
    return (
      <Screen title="이상 건" sub="결과를 보여 주지 못하고 있어요" focusTitle={reloads}>
        <ErrorPanel title={view.title} lines={view.lines} note={view.note} traceId={error.traceId} onAction={view.action ? onReload : undefined} />
      </Screen>
    );
  }

  if (data?.total === 0) {
    const waiting = data.uncollected;
    const none =
      waiting.length === 0
        ? { sub: '모두 불러왔고, 확인할 건이 없어요', title: '지금 볼 이상 건이 없어요', text: '송금과 문서를 모두 확인했어요.' }
        : {
            sub: '모으고 있는 종류에는 확인할 건이 없어요',
            title: `${kindNames((key) => !waiting.includes(key))} 건이 없어요`,
            text: `${kindNames((key) => waiting.includes(key))} 건은 ${NOT_COLLECTED_TEXT}. 없다는 뜻이 아니에요.`,
          };
    return (
      <Screen title={<Title total={0} />} sub={none.sub} focusTitle={reloads}>
        <section className="issues-none">
          <h2>{none.title}</h2>
          <p>{none.text}</p>
          <p>목록에서 빠져도 처리 중일 수 있어요. 재반환한 건은 거래에서 확인해 주세요.</p>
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
            오래된 것부터 보여요. <strong>목록에서 빠져도 처리 중일 수 있어요</strong>
          </>
        ) : (
          <span role="status">이상 건을 불러오고 있어요</span>
        )
      }
      focusTitle={reloads}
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
                  {count === undefined ? '' : data?.uncollected.includes(key) ? ` ${NOT_COLLECTED_TEXT}` : count === null ? ' 못 불러옴' : data && count === 0 && isZeroUnknown(data) ? '' : ` ${count}`}
                </Chip>
              );
            })}
            <span className="issues__order">오래된 순</span>
          </div>
          {data && data.total === null ? (
            <PartialNotice view={data} busy={isFetching} onReload={onReload} />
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

/** 걸러서 0건일 때. 못 받았거나 아직 모으지 않는 종류를 「없어요」라고 하지 않는다 */
function emptyText(view: IssueListView, kind: IssueKind | null): string {
  if (kind !== null && view.uncollected.includes(kind)) return `${ISSUE_KINDS[kind].label} 건은 ${NOT_COLLECTED_TEXT}`;
  if (kind === null || countOfKind(view, kind) === null || view.missing > 0) return '불러오지 못한 건이 있어 0건인지 알 수 없어요';
  if (view.mismatch) return '받은 건수가 맞지 않아 0건인지 알 수 없어요';
  return `${ISSUE_KINDS[kind].label} 건이 없어요`;
}

function PartialNotice({ view, busy, onReload }: { view: IssueListView; busy: boolean; onReload: () => void }) {
  const names = view.sourcesDown.map((name) => SOURCE_NAMES[name]).join(', ');
  const countsOnly = !names && view.missing === 0;
  return (
    <div className="issues-partial" role="status">
      <p>
        <strong>{names ? `${names} 서비스가 답하지 않아 일부만 보여요` : countsOnly ? '받은 건수가 맞지 않아 모두 몇 건인지 몰라요' : `${view.missing}건을 읽지 못해 일부만 보여요`}</strong>
        <span>{countsOnly ? '아래 줄은 받은 그대로예요' : '빠진 건이 0건이라는 뜻이 아니에요'}</span>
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
