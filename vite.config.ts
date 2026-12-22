// Vite 설정 · 주인: 진성민
// 개발 서버는 /api 요청을 VITE_DEV_PROXY_TARGET(기본 로컬 gateway 8080)으로 넘긴다.
// 그래서 로컬에서는 VITE_API_BASE_URL 을 비워 두면 gateway CORS(ADMIN_WEB_ORIGIN) 설정 없이 실제 API 를 부를 수 있다.
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const mockOff = fileURLToPath(new URL('./src/api/mock/off.ts', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react()],
    resolve: {
      // 목업을 끈 빌드는 목업 데이터(src/api/mock/fixtures)를 빈 모듈로 바꾼다. 코드 분기는 USE_MOCK 상수로 이미 빠진다
      alias: env.VITE_USE_MOCK === '1' ? [] : [{ find: /^\.\/mock\/fixtures\/.+\.ts$/, replacement: mockOff }],
    },
    server: {
      proxy: {
        '/api': { target: env.VITE_DEV_PROXY_TARGET || 'http://localhost:8080', changeOrigin: true },
      },
    },
    build: {
      // 배포 파일에 소스맵을 넣지 않는다(S3 + CloudFront 로 그대로 나감)
      sourcemap: false,
    },
  };
});
