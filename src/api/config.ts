// 환경 값 읽기 · 주인: 진성민
// Vite 가 import.meta.env 에 넣어 주는 VITE_ 값만 읽는다. 노드 테스트에서는 import.meta.env 가 없어 기본값을 쓴다.
// 앱(FrontEnd)의 EXPO_PUBLIC_USE_MOCK, EXPO_PUBLIC_API_BASE_URL 과 같은 이름 규칙이다.

// import.meta.env.VITE_* 를 그대로 써야 Vite 가 빌드 때 값으로 바꾸고, 목업 분기가 빌드 결과에서 빠진다.
// 노드 테스트에는 import.meta.env 가 없어서 ?. 로 읽는다(목업 꺼짐, 주소 없음).

/** VITE_USE_MOCK=1 일 때만 목업. .env.example 의 기본값이 1 이다 */
export const USE_MOCK = import.meta.env?.VITE_USE_MOCK === '1';

/** gateway 주소. 비우면 같은 주소(개발 서버는 /api 를 VITE_DEV_PROXY_TARGET 으로 넘김) */
export const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
