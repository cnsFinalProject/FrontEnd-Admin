// 린트 설정 · 주인: 진성민
// Vite React TypeScript 기본 구성(typescript-eslint, react-hooks, react-refresh)에 저장소 규칙 두 가지를 더한다.
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage'] },
  {
    files: ['**/*.{ts,tsx,js}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    // 설정 파일과 노드 테스트만 노드 전역(process 등)을 쓴다. 브라우저 코드는 쓰지 않는다
    files: ['*.{js,ts}', 'src/**/*.test.ts', 'src/testing/**'],
    languageOptions: { globals: globals.node },
  },
  {
    // 서버 부르기는 src/api 에서만(AGENTS.md 3). 화면과 기능 폴더에서 fetch 를 직접 쓰지 않는다
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/api/**', '**/*.test.ts', 'src/testing/**'],
    rules: {
      'no-restricted-globals': ['error', { name: 'fetch', message: '서버 부르기는 src/api 함수만 쓴다.' }],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'fetch', message: '서버 부르기는 src/api 함수만 쓴다.' },
        { object: 'globalThis', property: 'fetch', message: '서버 부르기는 src/api 함수만 쓴다.' },
      ],
    },
  },
  {
    // 토큰은 src/lib/session.ts 만 sessionStorage 에 둔다(확정 8). 다른 곳에서 브라우저 저장소를 직접 쓰지 않는다
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/session.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "Identifier[name='sessionStorage']", message: '로그인 정보는 src/lib/session.ts 만 다룬다.' },
        { selector: "Identifier[name='localStorage']", message: '관리자 웹은 localStorage 에 아무것도 두지 않는다(확정 8).' },
        { selector: "Literal[value=/^(session|local)Storage$/]", message: '브라우저 저장소는 src/lib/session.ts 만 다룬다.' },
      ],
    },
  },
  {
    // 테스트 도우미(src/testing)는 테스트에서만 불러온다(앱 FrontEnd 와 같은 규칙)
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.ts', 'src/testing/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['**/testing/*'], message: 'testing 폴더는 테스트에서만 불러온다.' }] }],
    },
  },
);
