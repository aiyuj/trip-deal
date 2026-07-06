import { test, expect } from '@playwright/test';

// MRT responses are mocked by e2e/mrt-mock-server.mjs (wired in via MRT_API_BASE
// in playwright.config.ts), not by page.route: the calls this app makes to MRT
// happen inside Next.js Server Components during SSR, so the browser-level
// page.route API never sees them.
test('home → card → detail shows CTA', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('도쿄')).toBeVisible();
  await page.getByRole('link', { name: /도쿄/ }).first().click();
  await expect(page).toHaveURL(/\/d\/NRT/);
  await expect(page.getByRole('link', { name: /항공권 보러가기/ })).toBeVisible();
});
