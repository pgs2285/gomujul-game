import { defineConfig } from 'vite';

// 주소가 바뀌어도 파일을 찾을 수 있게 상대 경로로 빌드한다
export default defineConfig({ base: './', build: { outDir: 'dist', target: 'es2022' } });
