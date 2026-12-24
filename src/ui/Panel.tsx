// 판과 판 안에서 되풀이되는 조각 · 주인: 진성민
// 피그마 「1219 ADMIN」 04~06 공통: 흰 판(r20), 맨 아래 조회 기록 띠, 불러오는 중 막대(02c).
import type { ReactNode } from 'react';
import './Panel.css';

export function Panel({ title, side, foot, className = '', children }: {
  title?: string;
  /** 제목 오른쪽 작은 글 */
  side?: ReactNode;
  /** 판 맨 아래 조회 기록 띠 */
  foot?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`panel ${className}`.trim()} aria-label={title}>
      {title ? (
        <div className="panel__head">
          <h2 className="panel__title">{title}</h2>
          {side ? <p className="panel__side">{side}</p> : null}
        </div>
      ) : null}
      {children}
      {foot ? <p className="panel__foot">{foot}</p> : null}
    </section>
  );
}

/** 연한 안내 칸. 줄마다 한 문장 */
export function Hint({ lines }: { lines: string[] }) {
  return (
    <p className="hint">
      {lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </p>
  );
}

/** 불러오는 중 막대. 읽어 주는 글은 화면이 따로 낸다 */
export function Skeleton({ width, height }: { width: number | string; height: number }) {
  return <span className="skeleton" style={{ width, height }} aria-hidden="true" />;
}
