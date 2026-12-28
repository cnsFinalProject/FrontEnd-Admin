// 08 서비스 상태, 08b 응답 없음과 느림, 08c 그래프를 못 불러옴, 08d 확인 전 · 주인: 진성민
// 피그마 「1219 ADMIN」 08~08d. F-ADM-08, API-ADM-08. 30초마다 새로 받는다.
import { useState } from 'react';
import { pageErrorView } from '../../domain/pageError.ts';
import { healthSummary, SERVICES, type ServiceView } from '../../domain/service.ts';
import { dayAndTime } from '../../lib/koreanTime.ts';
import { ErrorPanel } from '../../ui/ErrorPanel.tsx';
import { Screen } from '../layout/Screen.tsx';
import { GraphPanel } from './GraphPanel.tsx';
import { ServiceMap, StatusLegend } from './ServiceMap.tsx';
import { useServicesHealth } from './useServicesHealth.ts';
import './services.css';

/** 첫 답이 오기 전. 08d 와 같이 모두 확인 전으로 둔다 */
const WAITING: ServiceView[] = SERVICES.map((service) => ({ ...service, status: 'UNKNOWN', responseMs: null }));

export function ADM08Services() {
  const { health, error, isStale, refetch } = useServicesHealth();
  /** 「다시 불러오기」를 누른 횟수. 누른 버튼이 사라져도 초점을 잃지 않게 제목으로 옮긴다. 30초마다 저절로 받을 때는 옮기지 않는다 */
  const [reloads, setReloads] = useState(0);

  function reload() {
    setReloads((n) => n + 1);
    void refetch();
  }

  // 권한이 없어졌으면 앞서 받은 상태도 보이지 않는다
  if (error && (!health || error.status === 403)) {
    const view = pageErrorView(error, { object: '서비스 상태를', service: '관리자 서비스' });
    return (
      <Screen title="서비스 상태" sub="결과를 보여 주지 못하고 있어요" focusTitle={reloads}>
        <ErrorPanel title={view.title} lines={view.lines} note={view.note && '정상이라는 뜻이 아니에요'} traceId={error.traceId} onAction={view.action ? reload : undefined} />
      </Screen>
    );
  }

  const services = health?.services ?? WAITING;
  return (
    <Screen
      title="서비스 상태"
      sub={
        health?.checkedAt ? (
          <>
            <strong>{dayAndTime(health.checkedAt)}</strong>에 확인했어요
            {error || isStale ? <span className="services-late">. 그 뒤로 새로 확인하지 못했어요</span> : null}
          </>
        ) : (
          '상태를 확인하고 있어요'
        )
      }
      focusTitle={reloads}
    >
      <section className="services-now" aria-labelledby="services-now-title" aria-busy={!health}>
        <div className="services-head">
          <h2 id="services-now-title">지금 상태</h2>
          <p className="services-head__summary" role="status">
            {healthSummary(services).map(({ tone, text }, i) => (
              <span key={text}>
                {i > 0 ? ', ' : ''}
                <strong className={`is-${tone}`}>{text}</strong>
              </span>
            ))}
          </p>
          <StatusLegend />
        </div>
        <ServiceMap services={services} />
      </section>
      <GraphPanel graph={health?.graph} />
    </Screen>
  );
}
