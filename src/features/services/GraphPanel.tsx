// 그래프 자리와 Grafana 링크 · 주인: 진성민
// 그래프는 Grafana 가 그린다(확정 45, 46). Grafana 를 붙이기 전이라 자리와 링크만 두고, 예시 그래프나 숫자를 그리지 않는다.
import type { GraphView } from '../../domain/service.ts';

const GRAPHS = ['요청 수', '오류 비율', '응답 시간', 'CPU와 메모리', 'Kafka 대기', '지난 24시간 요청'];

/** graph 가 없으면 아직 받는 중 */
export function GraphPanel({ graph }: { graph: GraphView | undefined }) {
  const link = graph?.linkUrl;
  return (
    <section className="services-graph" aria-labelledby="services-graph-title" aria-busy={!graph}>
      <div className="services-head">
        <h2 id="services-graph-title">그래프</h2>
        <p className="services-head__note">Grafana가 그려요</p>
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer">
            Grafana에서 자세히 보기
          </a>
        ) : null}
      </div>
      {graph && graph.state !== 'ready' ? (
        <div className="services-graph__failed">
          <h3>{graph.state === 'down' ? '그래프를 불러오지 못했어요' : '그래프가 아직 연결되지 않았어요'}</h3>
          <p>위의 지금 상태는 그대로 볼 수 있어요</p>
          {link ? (
            <a href={link} target="_blank" rel="noopener noreferrer">
              Grafana에서 열기
            </a>
          ) : null}
        </div>
      ) : (
        <ul className="services-graph__slots">
          {GRAPHS.map((name) => (
            <li key={name}>
              <strong>{name}</strong>
              <span>{graph ? '그래프 연결 전' : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
