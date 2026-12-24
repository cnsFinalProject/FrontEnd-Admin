// 이어서 누른 두 번째 누름 가리기 · 주인: 진성민
// 조회는 부를 때마다 조회 기록이 한 줄 남는다(F-ADM-07). 「찾기」를 두 번 누르거나 Enter 를 누르고 있어서 기록이 더 남지 않게 한다.
// 답이 빠르면 두 번째 누름 때는 이미 결과가 떠 있어서, 기다리는 중인지만 봐서는 막지 못한다.

/** 마우스로 이어서 누른 두 번째부터 true. 한 번 누름은 detail 1, 키보드와 화면 읽기 프로그램의 누름은 0 이나 1 이라 지나간다 */
export function isRepeatClick(event: { detail: number }): boolean {
  return event.detail >= 2;
}

/** Enter 를 누르고 있어서 저절로 되풀이된 것이면 true */
export function isHeldEnter(event: { key: string; repeat: boolean }): boolean {
  return event.key === 'Enter' && event.repeat;
}
