// 왼쪽 메뉴와 화면 주소 · 주인: 진성민
// 메뉴 6개와 순서는 피그마 「1219 ADMIN」 02 운영 현황(2277:844) 왼쪽 메뉴 그대로다(확정 38: 서비스 상태 화면 따로).
// 화면 번호는 피그마 프레임 번호와 기능명세 화면 ID(ADM02 등)가 같다. WBS 는 바로바로_WBS 「WBS」 탭 4.7.x.

export type MenuKey = 'overview' | 'issues' | 'contracts' | 'transfers' | 'members' | 'services';

export type MenuItem = {
  key: MenuKey;
  path: string;
  label: string;
  /** 피그마 「1219 ADMIN」 프레임 번호 = 기능명세 화면 ID 의 숫자 */
  screen: string;
  /** 피그마 프레임 node-id */
  figmaNode: string;
  /** 이 화면을 만드는 WBS 줄 */
  wbs: string;
  /** 부르는 API(API 명세 초안 v0.6.54) */
  apis: string[];
  /** 기능명세 */
  features: string[];
};

export const MENU: readonly MenuItem[] = [
  { key: 'overview', path: '/overview', label: '운영 현황', screen: '02', figmaNode: '2277:844', wbs: '4.7.3', apis: ['API-ADM-02', 'API-ADM-08'], features: ['F-ADM-02', 'F-TR-23'] },
  { key: 'issues', path: '/issues', label: '이상 건', screen: '03', figmaNode: '2277:1487', wbs: '4.7.7', apis: ['API-ADM-06', 'API-ADM-13'], features: ['F-ADM-06', 'F-CTR-21', 'F-TR-23'] },
  { key: 'contracts', path: '/contracts', label: '계약', screen: '05', figmaNode: '2277:4381', wbs: '4.7.5', apis: ['API-ADM-04', 'API-ADM-12'], features: ['F-ADM-04', 'F-ADM-07'] },
  { key: 'transfers', path: '/transfers', label: '거래', screen: '06', figmaNode: '2277:5234', wbs: '4.7.6', apis: ['API-ADM-05'], features: ['F-ADM-05', 'F-ADM-07'] },
  { key: 'members', path: '/members', label: '회원', screen: '04', figmaNode: '2277:5897', wbs: '4.7.4', apis: ['API-ADM-03', 'API-ADM-11'], features: ['F-ADM-03', 'F-ADM-07'] },
  { key: 'services', path: '/services', label: '서비스 상태', screen: '08', figmaNode: '2277:7215', wbs: '4.7.9', apis: ['API-ADM-08'], features: ['F-ADM-08'] },
];

/** 로그인하면 운영 현황으로 간다(F-ADM-01) */
export const HOME_PATH = MENU[0].path;

export const LOGIN_PATH = '/login';

/** 주소로 메뉴를 찾는다. /contracts/123 처럼 상세 주소도 그 메뉴로 본다 */
export function menuForPath(pathname: string): MenuItem | undefined {
  return MENU.find((item) => pathname === item.path || pathname.startsWith(`${item.path}/`));
}

/** 피그마 프레임 주소 */
export function figmaUrl(node: string): string {
  return `https://www.figma.com/design/SeKpXnfrEZpwOXxSc1CVlh/NOD?node-id=${node.replace(':', '-')}`;
}
