// 진행 중 계약 상태 막대 · 주인: 진성민
// 피그마 02: 다섯 상태를 한 색 막대로, 막대 끝에 건수. 가장 많은 상태가 가장 긴 막대이고 길이는 건수에 비례한다.
import { ACTIVE_STATUSES } from '../../domain/dashboard.ts';
import type { StatusCount } from '../../types/operations.ts';
import { Skeleton } from '../../ui/Panel.tsx';

/** 02c 의 막대 자리 */
const LOADING_WIDTHS = [300, 180, 140, 110, 560];

export function ContractBars({ total, distribution, loading }: { total: number | null; distribution: StatusCount[] | null; loading: boolean }) {
  const max = Math.max(1, ...(distribution ?? []).map((item) => item.count));
  return (
    <section className="bars" aria-labelledby="bars-title">
      <div className="bars__head">
        <h2 id="bars-title">진행 중 계약 상태</h2>
        {total === null ? null : <p>모두 {total.toLocaleString('ko-KR')}건</p>}
      </div>
      {!loading && !distribution ? (
        <div className="missing-note">
          <strong>못 불러옴</strong>
          <span>0건이라는 뜻이 아니에요</span>
        </div>
      ) : (
        <ul className="bars__list">
          {ACTIVE_STATUSES.map(({ status, label }, i) => {
            const count = distribution?.[i].count ?? 0;
            return (
              <li key={status}>
                <span className="bars__label">{label}</span>
                {loading ? (
                  <Skeleton width={LOADING_WIDTHS[i]} height={40} />
                ) : (
                  <span className="bars__track">
                    <span className="bars__bar" style={{ flexBasis: `${(count / max) * 100}%` }} aria-hidden="true" />
                    <span className="bars__count">
                      {count.toLocaleString('ko-KR')}
                      <small>건</small>
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
