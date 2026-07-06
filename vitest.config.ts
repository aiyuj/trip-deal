import { defineConfig, configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
    // e2e/**는 Playwright 전용 스펙이라 vitest 기본 include 패턴에서 제외한다.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
});
