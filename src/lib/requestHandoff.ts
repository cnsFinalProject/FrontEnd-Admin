// 다른 화면에서 고른 요청번호를 거래 화면에 넘기기 · 주인: 진성민
// 번호를 브라우저 주소나 방문 기록(history.state)에 남기지 않으려고 메모리에 한 건만 두고, 기록에는 순번만 넣는다.
// 한 번 꺼내면 지운다. 새로 고침이나 뒤로 가기로 다시 열려도 조회가 저절로 나가 기록이 남지 않는다.

let held: { id: number; requestNo: string } | null = null;
let lastId = 0;

/** navigate('/transfers', { state: handOff(requestNo) }) 로 쓴다 */
export function handOff(requestNo: string): { handoff: number } {
  held = { id: ++lastId, requestNo };
  return { handoff: held.id };
}

/** 이 화면으로 넘긴 번호를 한 번만 꺼낸다 */
export function takeHandoff(state: unknown): string | null {
  const id = typeof state === 'object' && state !== null && 'handoff' in state ? state.handoff : null;
  if (!held || held.id !== id) return null;
  const { requestNo } = held;
  held = null;
  return requestNo;
}
