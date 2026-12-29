// 운영 현황 맨 위 서비스 상태 한 줄 · 주인: 진성민
// 누르면 서비스 상태 화면으로 간다(F-ADM-02). 이 줄을 못 받아도 아래 숫자는 그대로 보인다.
import { Link } from 'react-router';
import { healthStrip } from '../../domain/service.ts';
import { Skeleton } from '../../ui/Panel.tsx';
import { useServicesHealth } from '../services/useServicesHealth.ts';

export function HealthStrip() {
  const { health, error } = useServicesHealth();
  const line = healthStrip(health?.services, error);
  return (
    <section className={`health-strip${line ? ` is-${line.tone}` : ''}`} aria-label="서비스 상태" aria-busy={!line}>
      {line ? (
        <p className="health-strip__text">
          <strong>{line.text}</strong>
          <span>{line.names}</span>
        </p>
      ) : (
        <Skeleton width={300} height={16} />
      )}
      <Link className="health-strip__link" to="/services">
        서비스 상태 보기
      </Link>
    </section>
  );
}
