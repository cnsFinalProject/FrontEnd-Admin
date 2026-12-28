// 조회 기록이 남지 않는 조회(운영 현황, 이상 건, 서비스 상태)의 공통 설정 · 주인: 진성민
// - gcTime 0: 화면을 나갔다 오면 앞 숫자를 잠깐이라도 다시 보이지 않고 새로 불러온다
// - networkMode always: 인터넷이 끊기면 멈춰 기다리지 않고 실패로 끝낸다. 기다리면 옛 상태가 「정상」으로 남는다
export const LIVE_QUERY = { gcTime: 0, networkMode: 'always' } as const;
