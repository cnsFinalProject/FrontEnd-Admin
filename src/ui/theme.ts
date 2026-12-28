// 디자인 토큰 · 주인: 진성민
// 값은 피그마 「1219 ADMIN」(SeKpXnfrEZpwOXxSc1CVlh, 페이지 2276:2)을 12.22 반영본(로그인 다3·바2, 색 「세게」 29장)에서 잰 것이다.
// 이름은 앱(FrontEnd src/ui/theme.ts)과 뜻이 같으면 같은 이름을 쓴다(bg, surface, dark, ink, muted, line, action, actionShade, danger ...).
// 관리자 웹은 CSS 를 쓰므로 이 값을 applyTheme() 가 :root 의 CSS 변수(--color-bg 등)로 넣고, .css 파일은 var() 만 쓴다.
// .css 와 .tsx 에 # 색값을 직접 쓰지 않는다(theme.test.ts 가 검사).

/** 색 */
export const colors = {
  // 바탕과 면
  /** 화면 바탕(02~08) */
  bg: '#F7F7F1',
  /** 판, 입력칸, 위쪽 이름 상자 */
  surface: '#FFFFFF',
  /** 왼쪽 메뉴, 로그인 바탕 = 앱 dark 와 같은 값 */
  dark: '#2B2F22',
  /** 왼쪽 메뉴 고른 칸, 로그인 권한 표 줄 */
  darkRaised: '#3D4030',
  /** 로그인 아래 바(바2) */
  bar: '#A3A792',
  /** 07 안내 칸, 역할 알약 면 */
  chip: '#ECEEDF',
  /** 오른쪽 연두 판(02, 03) */
  panelTint: '#E4E8D3',
  /** 연두 판 아래 두께 */
  panelTintShade: '#BEC3A6',
  /** 구성도 연결선(08) */
  wire: '#9AA17F',
  /** 연두 판 위 작은 칸 아래 두께 */
  rowShade: '#D3D7BF',

  // 글자
  /** 제목, 값(관리자 화면 ink, 앱 ink 와 다른 값) */
  ink: '#262819',
  /** 라벨, 설명 */
  muted: '#62655A',
  /** 작은 설명, 시각(「세게」 규칙: 흐린 #8A8D78 → 진하게) */
  caption: '#6A705A',
  /** 입력칸 안내문 */
  placeholder: '#8F937F',
  /** 어두운 바탕 위 글자 */
  onDark: '#DDE2C9',
  /** 어두운 바탕 위 흐린 글자, 메뉴 글자 */
  onDarkMuted: '#A3A792',
  /** 어두운 바탕 위 아주 작은 설명 */
  onDarkFaint: '#8A8D78',
  /** 어두운 바탕 위 큰 제목 */
  onDarkStrong: '#F7F7F1',
  /** 어두운 이상 건 판의 지연, 실패 글자(02) */
  onDarkBlue: '#BFCDEA',
  onDarkRed: '#F7CDC4',

  // 올리브(주 색)
  /** 주 버튼, 고른 표시 */
  action: '#4E5738',
  /** 숫자 강조, 끝난 단계, 테두리 버튼 */
  olive: '#5A6640',
  /** 주 버튼 두께 */
  actionShade: '#353C24',
  /** 어두운 판 위 작은 칸(05b 갚은 돈, 남은 돈) */
  actionRaised: '#5F6945',
  /** 판 아래 두께 */
  plateShade: '#C4C8AF',

  /** 불러오는 중 막대, 아직인 단계 막대 */
  skeleton: '#E3E6D6',

  // 선
  /** 입력칸, 이름 상자 테두리 */
  line: '#CDD1B8',
  /** 이름 상자 가운데 세로선 */
  lineDivider: '#DCDECE',
  /** 어두운 바탕 위 선, 알약 테두리 */
  lineOnDark: '#4A4E3C',

  // 노랑(봐야 할 곳)
  /** ADMIN 표시, 이번 차례 */
  accentYellow: '#F2C230',
  due: '#E8B21C',
} as const;

/**
 * 상태 색(「세게」 규칙, 12.22 진성민이 시안 보고 고름).
 * red = 실패, 반환 보류, 거절, 응답 없음, 잠김 / blue = 확인 중, 점검 대기, 지연, 대기, 보내는 중 /
 * yel = 느림, 지금 단계 / grn = 정상, 상환 중, 다 갚음 / gry = 확인 전, 예정.
 * fg 글자, bg 알약 면, line 테두리, soft 줄 바탕, solid 띠와 점.
 */
export const status = {
  red: { fg: '#B8382A', bg: '#FBE1DC', line: '#E8A79B', soft: '#FDF0ED', solid: '#B8382A', deep: '#9A2A1A' },
  blue: { fg: '#3F5FA0', bg: '#E6EEFC', line: '#A9BCE3', soft: '#F4F8FF', solid: '#3F5FA0', deep: '#1F3A70' },
  yel: { fg: '#6B4E00', bg: '#FFF6D8', line: '#E8C65A', soft: '#FFFBEA', solid: '#E8B21C', deep: '#8A6A08' },
  grn: { fg: '#2F5A1E', bg: '#E2EED8', line: '#B5CC9F', soft: '#F1F7EC', solid: '#2F5A1E', deep: '#2F5A1E' },
  gry: { fg: '#5B6150', bg: '#EEEFE6', line: '#D5D8C4', soft: '#FAFAF5', solid: '#5B6150', deep: '#5B6150' },
} as const;

export type StatusTone = keyof typeof status;

/** 글꼴. 피그마 전체가 Gothic A1(@fontsource/gothic-a1, 400~900) */
export const fonts = {
  body: "'Gothic A1', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
} as const;

/** 둥글기 */
export const radius = {
  /** 입력칸 */
  input: 12,
  /** 메뉴 칸, 버튼, 이름 상자, 안내 칸 */
  control: 14,
  /** 판(07 카드) */
  plate: 20,
  /** 값 하나를 크게 보이는 작은 판(02, 04b) */
  tile: 22,
  /** 로그인 판 */
  card: 24,
  /** 알약 */
  pill: 999,
} as const;

/** 그림자. 판과 버튼은 아래 두께(블러 0) + 부드러운 그림자(앱과 같은 결) */
export const shadow = {
  plate: `0 4px 0 ${colors.plateShade}, 0 14px 30px rgba(78, 87, 56, 0.10)`,
  card: `inset 0 2px 0 ${colors.surface}, 0 5px 0 ${colors.plateShade}, 0 14px 30px rgba(78, 87, 56, 0.13)`,
  button: `0 4px 0 ${colors.actionShade}`,
  panelTint: `inset 0 3px 0 rgba(255, 255, 255, 0.6), 0 6px 0 ${colors.panelTintShade}, 0 14px 30px rgba(78, 87, 56, 0.10)`,
  row: `0 3px 0 ${colors.rowShade}`,
  dialog: `0 6px 0 ${colors.plateShade}, 0 24px 60px rgba(38, 40, 25, 0.35)`,
  tile: `0 4px 0 ${colors.plateShade}, 0 10px 20px rgba(78, 87, 56, 0.10)`,
  tileDark: `inset 0 2px 0 rgba(255, 255, 255, 0.2), 0 5px 0 ${colors.actionShade}, 0 10px 20px rgba(78, 87, 56, 0.13)`,
} as const;

/** 크기(피그마 1440 x 900 기준) */
export const layout = {
  /** 왼쪽 메뉴 폭 */
  navWidth: 92,
  /** 메뉴 칸 폭과 높이 */
  navItemWidth: 72,
  navItemHeight: 64,
  /** 본문 좌우 여백(메뉴 오른쪽 끝에서 제목까지 48) */
  pageX: 48,
  /** 본문 위 여백 */
  pageTop: 24,
} as const;

/** CSS 변수 이름과 값. applyTheme 와 theme.test.ts 가 같이 쓴다 */
export function cssVariables(): Record<string, string> {
  const vars: Record<string, string> = {};
  const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  for (const [name, value] of Object.entries(colors)) vars[`--color-${kebab(name)}`] = value;
  for (const [tone, set] of Object.entries(status)) {
    for (const [part, value] of Object.entries(set)) vars[`--status-${tone}-${part}`] = value;
  }
  for (const [name, value] of Object.entries(radius)) vars[`--radius-${kebab(name)}`] = `${value}px`;
  for (const [name, value] of Object.entries(shadow)) vars[`--shadow-${kebab(name)}`] = value;
  for (const [name, value] of Object.entries(layout)) vars[`--layout-${kebab(name)}`] = `${value}px`;
  vars['--font-body'] = fonts.body;
  return vars;
}

/** 시작할 때 한 번 :root 에 CSS 변수를 넣는다 */
export function applyTheme(root: HTMLElement): void {
  for (const [name, value] of Object.entries(cssVariables())) root.style.setProperty(name, value);
}
