// 서비스 구성도 · 주인: 진성민
// 앱과 관리자 웹이 관문을 지나 일곱 서비스로 간다(확정 47). 상태는 색만이 아니라 모양과 글로도 구분한다.
import { SERVICE_STATUS, type ServiceView } from '../../domain/service.ts';
import type { ServiceStatus } from '../../types/operations.ts';

const STATUSES = Object.keys(SERVICE_STATUS) as ServiceStatus[];

function StatusIcon({ status }: { status: ServiceStatus }) {
  return (
    <svg className="service-icon" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      {status === 'UP' ? <circle cx="11" cy="11" r="11" fill="var(--status-grn-solid)" /> : null}
      {status === 'SLOW' ? <path d="M11 1.5 21.5 20.5H.5z" fill="var(--color-due)" /> : null}
      {status === 'DOWN' ? <rect width="22" height="22" rx="5" fill="var(--status-red-solid)" /> : null}
      {status === 'UNKNOWN' ? <circle cx="11" cy="11" r="10" fill="none" stroke="var(--color-wire)" strokeWidth="2" /> : null}
      <path
        d={{ UP: 'm6.8 11.3 2.9 2.9 5.4-6', SLOW: 'M11 8v5.6M11 16.6v.1', DOWN: 'm7.5 7.5 7 7m0-7-7 7', UNKNOWN: 'M8.2 11h5.6' }[status]}
        fill="none"
        stroke={status === 'UNKNOWN' ? 'var(--color-muted)' : 'var(--color-surface)'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StatusLegend() {
  return (
    <ul className="services-legend" aria-label="표시 뜻">
      {STATUSES.map((status) => (
        <li key={status}>
          <StatusIcon status={status} />
          {SERVICE_STATUS[status].label}
        </li>
      ))}
    </ul>
  );
}

export function ServiceMap({ services }: { services: ServiceView[] }) {
  const gateway = services.find((service) => service.name === 'gateway');
  return (
    <div className="service-map">
      <ul className="service-map__clients" aria-label="들어오는 곳">
        <li>
          <strong>앱</strong>
          <span>회원이 써요</span>
        </li>
        <li>
          <strong>관리자 웹</strong>
          <span>운영자가 써요</span>
        </li>
      </ul>
      <span className="service-map__join" aria-hidden="true">
        <i />
      </span>
      {gateway ? <ServiceCard service={gateway} /> : null}
      <span className="service-map__wire" aria-hidden="true" />
      <div className="service-map__group">
        {services
          .filter((service) => service.name !== 'gateway')
          .map((service) => (
            <ServiceCard key={service.name} service={service} />
          ))}
        <p>
          응답 시간은
          <br />
          상태를 확인할 때 걸린 시간
        </p>
      </div>
    </div>
  );
}

function ServiceCard({ service }: { service: ServiceView }) {
  const { label, tone } = SERVICE_STATUS[service.status];
  return (
    <article className={`service-card is-${tone}`} aria-label={`${service.label} ${label}`}>
      <h3>{service.label}</h3>
      <StatusIcon status={service.status} />
      <p className="service-card__name">{service.name}</p>
      <p className="service-card__status">
        <strong>{label}</strong>
        {/* 응답 없음은 두 번 이어서 답이 없을 때다(코드 정의 ServiceStatus) */}
        <span>{service.status === 'DOWN' ? '2번 연속' : service.responseMs === null ? '' : `${service.responseMs.toLocaleString('ko-KR')}ms`}</span>
      </p>
    </article>
  );
}
