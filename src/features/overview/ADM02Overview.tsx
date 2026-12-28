// 02 운영 현황, 02b 일부 서비스가 답하지 않음, 02c 불러오는 중 · 주인: 진성민
// 피그마 「1219 ADMIN」 2277:844, 2277:1064, 2277:1284. F-ADM-02, API-ADM-02. 맨 위 한 줄은 API-ADM-08.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getDashboard } from '../../api/dashboard.ts';
import type { DashboardView } from '../../domain/dashboard.ts';
import { isGroupUncollected, NOT_COLLECTED_TEXT } from '../../domain/issue.ts';
import { pageErrorView } from '../../domain/pageError.ts';
import { dayAndTime, monthName } from '../../lib/koreanTime.ts';
import { LIVE_QUERY } from '../../lib/liveQuery.ts';
import type { ApiError } from '../../types/index.ts';
import { ErrorPanel } from '../../ui/ErrorPanel.tsx';
import { Skeleton } from '../../ui/Panel.tsx';
import { Screen } from '../layout/Screen.tsx';
import { ContractBars } from './ContractBars.tsx';
import { HealthStrip } from './HealthStrip.tsx';
import { RecentIssues } from './RecentIssues.tsx';
import './overview.css';

export function ADM02Overview() {
  const { data, error, refetch } = useQuery<DashboardView, ApiError>({ queryKey: ['dashboard'], queryFn: getDashboard, ...LIVE_QUERY });
  /** 「다시 불러오기」를 누른 횟수. 누른 버튼이 사라져도 초점을 잃지 않게 제목으로 옮긴다 */
  const [reloads, setReloads] = useState(0);

  function reload() {
    setReloads((n) => n + 1);
    void refetch();
  }

  if (error) {
    const view = pageErrorView(error, { object: '운영 현황을', service: '관리자 서비스' });
    return (
      <Screen title="운영 현황" sub="결과를 보여 주지 못하고 있어요" focusTitle={reloads}>
        <ErrorPanel title={view.title} lines={view.lines} note={view.note} traceId={error.traceId} onAction={view.action ? reload : undefined} />
      </Screen>
    );
  }

  return (
    <Screen
      title="운영 현황"
      sub={
        data ? (
          <>
            <strong>{dayAndTime(data.asOf)}</strong> 기준이에요
          </>
        ) : (
          <span role="status">숫자를 불러오고 있어요</span>
        )
      }
      focusTitle={reloads}
    >
      <HealthStrip />
      <div className="overview" aria-busy={!data}>
        <div className="overview__main">
          <Tiles data={data} />
          <ContractBars total={data?.active ?? null} distribution={data?.distribution ?? null} loading={!data} />
        </div>
        <RecentIssues data={data} />
      </div>
    </Screen>
  );
}

function Tiles({ data }: { data: DashboardView | undefined }) {
  if (!data) {
    return (
      <div className="kpis" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div className="kpi kpi--loading" key={i}>
            <Skeleton width={70} height={14} />
            <Skeleton width={120} height={44} />
            <Skeleton width={140} height={12} />
          </div>
        ))}
      </div>
    );
  }
  const { issueCounts } = data;
  return (
    <ul className="kpis">
      <Tile dark label="이상 건" value={issueCounts?.total ?? null} unit="건">
        {issueCounts?.delayed === 0 && isGroupUncollected(data.issueUncollected, 'delayed') ? (
          <span className="kpi__two">
            <span className="kpi__failed">실패 {issueCounts.failed}</span>
            <span className="kpi__delayed">지연 {NOT_COLLECTED_TEXT}</span>
          </span>
        ) : issueCounts ? (
          <>
            <span className="kpi__delayed">지연 {issueCounts.delayed},</span> <span className="kpi__failed">실패 {issueCounts.failed}</span>
          </>
        ) : null}
      </Tile>
      <Tile label="가입 회원" value={data.members} unit="명">
        가입을 마친 사람
      </Tile>
      <Tile label="진행 중 계약" value={data.active} unit="건">
        협상 중부터 상환 중까지
      </Tile>
      <Tile label="이번 달 체결" value={data.concluded} unit="건">
        {monthName(data.asOf)}에 두 사람이 서명
      </Tile>
    </ul>
  );
}

function Tile({ label, value, unit, dark = false, children }: { label: string; value: number | null; unit: '건' | '명'; dark?: boolean; children: React.ReactNode }) {
  const missing = value === null;
  const text = missing ? '' : value.toLocaleString('ko-KR');
  return (
    <li className={`kpi${dark && !missing ? ' is-dark' : ''}${missing ? ' is-missing' : ''}`}>
      <p className="kpi__label">{label}</p>
      {missing ? (
        <p className="kpi__missing">못 불러옴</p>
      ) : (
        <p className={`kpi__value${text.length > 3 ? ' is-long' : ''}`}>
          {text}
          <span>{unit}</span>
        </p>
      )}
      <p className="kpi__note">{missing ? `0${unit}이라는 뜻이 아니에요` : children}</p>
    </li>
  );
}
