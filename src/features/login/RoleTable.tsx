// 01 로그인 왼쪽 「계정 권한」 표 · 주인: 진성민
// 근거: 확정 7(세 역할 같은 화면), 13(재반환은 ADMIN 만), 6(이름, 전화번호, 계좌번호 가림), 38(메뉴 6개).
import { OPERATOR_ROLES } from '../../types/index.ts';

const ROWS: { label: string; allowed: readonly string[]; strong?: boolean }[] = [
  { label: '6개 화면 보기', allowed: OPERATOR_ROLES },
  { label: '반환 보류 건 재반환', allowed: ['ADMIN'], strong: true },
];

function Check({ strong }: { strong?: boolean }) {
  return (
    <span className={`role-table__check${strong ? ' is-strong' : ''}`}>
      <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
        <path d="M2.5 7.2l2.9 2.9 6-6.2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="visually-hidden">됨</span>
    </span>
  );
}

export function RoleTable() {
  return (
    <div className="role-table">
      <h2 className="role-table__title">계정 권한</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">할 수 있는 일</span>
            </th>
            {OPERATOR_ROLES.map((role) => (
              <th key={role} scope="col" className={role === 'ADMIN' ? 'is-admin' : undefined}>
                {role}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {OPERATOR_ROLES.map((role) => (
                <td key={role}>
                  {row.allowed.includes(role) ? (
                    <Check strong={row.strong} />
                  ) : (
                    <span className="role-table__no">
                      <span className="visually-hidden">안 됨</span>
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="role-table__note">이름, 전화번호, 계좌번호는 모든 역할에서 가려져요</p>
    </div>
  );
}
