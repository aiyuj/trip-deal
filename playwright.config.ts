import { defineConfig } from '@playwright/test';

// App and MRT-mock ports are chosen away from 3000/4000 to avoid clashing with
// whatever else might already be running locally on this machine.
const APP_PORT = 3100;
const MOCK_PORT = 4100;

// e2e runs against a real production build (`next build && next start`) with
// MRT_API_BASE pointed at a local mock HTTP server (e2e/mrt-mock-server.mjs)
// instead of the real MyRealTrip API — see that file for why `page.route`
// alone can't do this (MRT calls happen server-side, not in the browser).
export default defineConfig({
  testDir: './e2e',
  webServer: [
    {
      command: 'node e2e/mrt-mock-server.mjs',
      port: MOCK_PORT,
      reuseExistingServer: !process.env.CI,
      env: { MOCK_PORT: String(MOCK_PORT) },
    },
    {
      command: 'npm run build && npm run start',
      url: `http://localhost:${APP_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        PORT: String(APP_PORT),
        MRT_MODE: 'live',
        MRT_API_KEY: 'e2e',
        MRT_MYLINK_ID: '1234567',
        MRT_API_BASE: `http://localhost:${MOCK_PORT}`,
      },
    },
  ],
  use: { baseURL: `http://localhost:${APP_PORT}` },
});
