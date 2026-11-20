import { test, expect } from '@playwright/test';

test('verifies live DOM rendering of all Cno.to card variants', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.waitForSelector('.movie-card', { timeout: 20000 });

  const top10Count = await page.locator('.movie-card--top10').count();
  const splitCount = await page.locator('.movie-card--split').count();
  const landscapeCount = await page.locator('.movie-card--landscape').count();
  const standardCount = await page.locator('.movie-card:not(.movie-card--top10):not(.movie-card--split):not(.movie-card--landscape)').count();

  console.log(`Live DOM counts -> Top10: ${top10Count}, Split: ${splitCount}, Landscape: ${landscapeCount}, Standard: ${standardCount}`);

  expect(top10Count).toBeGreaterThan(0);
  expect(splitCount).toBeGreaterThan(0);
  expect(landscapeCount).toBeGreaterThan(0);
  expect(standardCount).toBeGreaterThan(0);
});
