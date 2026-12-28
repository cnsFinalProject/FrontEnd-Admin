// 상태 알약 · 주인: 진성민
// 피그마 「1219 ADMIN」 12.22 「세게」 색. 제목 옆은 solid(04b, 04c), 줄 안은 연한 면과 테두리(05).
import type { StatusTone } from './theme.ts';
import './StatusPill.css';

export function StatusPill({ label, tone, solid = false }: { label: string; tone: StatusTone; solid?: boolean }) {
  return <span className={`status-pill is-${tone}${solid ? ' is-solid' : ''}`}>{label}</span>;
}
