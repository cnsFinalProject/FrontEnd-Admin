// 운영 현황 목업 데이터 · 주인: 진성민
// 숫자는 모두 지어낸 값이다. 이상 건 수는 이상 건 목업에서 세어 두 화면이 어긋나지 않게 한다.
import { ISSUE_KINDS } from '../../../domain/issue.ts';
import type { AdminDashboardResponse } from '../../../types/operations.ts';
import { mockIssues } from './issues.ts';
import { currentScenario, downServices, failIfAsked } from './scenario.ts';

export { mockDelay } from './scenario.ts';

export function mockDashboard(scenario: string = currentScenario(), now: number = Date.now()): AdminDashboardResponse {
  failIfAsked(scenario);
  const down = downServices(scenario);
  const empty = scenario === 'empty';
  const ok = (service: string) => !down.includes(service);
  const issues = empty ? [] : mockIssues(now).filter((issue) => ok(ISSUE_KINDS[issue.issueKind].source));
  const group = (name: 'delayed' | 'failed') => issues.filter((issue) => ISSUE_KINDS[issue.issueKind].group === name).length;
  const n = (value: number) => (empty ? 0 : value);
  return {
    members: ok('user') ? n(312) : null,
    activeContracts: ok('contract') ? n(118) : null,
    concludedThisMonth: ok('contract') ? n(34) : null,
    statusDistribution: ok('contract')
      ? [
          { status: 'NEGOTIATING', count: n(21) },
          { status: 'SIGNING', count: n(9) },
          { status: 'CONCLUDED', count: n(6) },
          { status: 'DISBURSING', count: n(4) },
          { status: 'REPAYING', count: n(78) },
        ]
      : null,
    // 지연은 송금만, 실패는 송금과 문서를 함께 센다
    issueSummary: { delayed: ok('trade') ? group('delayed') : null, failed: ok('trade') && ok('document') ? group('failed') : null },
    issues,
    issueTotalCount: ok('trade') && ok('document') ? issues.length : null,
    unavailable: down,
    asOf: new Date(now).toISOString(),
  };
}
