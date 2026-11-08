import { expect, test } from '@playwright/test';

import { mockTvApi } from './fixtures';
test.beforeEach(async ({page}) => { await mockTvApi(page); });
test('uses the FlexPhim logo and opens a searchable catalog', async ({page}) => {
  await page.goto('/');
  await expect(page.getByAltText('FlexPhim', {exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Tìm kiếm', exact: true}).click();
  await expect(page.getByPlaceholder('Tìm phim, diễn viên...')).toBeVisible();
  await page.getByPlaceholder('Tìm phim, diễn viên...').fill('Phim');
  await expect(page.getByRole('dialog', {name: 'Tìm kiếm'}).getByRole('button', {name: 'Mở Phim kiểm tra', exact: true})).toBeVisible();
});
test('shows every server and never starts a fixture before a source is selected', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button', {name: 'Chi tiết', exact: true}).click();
  const dialog = page.getByRole('dialog', {name: 'Chi tiết phim'});
  await expect(dialog).toBeVisible();
  for (const provider of ['kkphim','ophim','nguonc','vsmov','vicdn','xink','fp']) await expect(dialog.getByRole('button', {name: provider, exact: true})).toBeVisible();
  expect(await page.locator('video').count()).toBe(0);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('[data-focus-id="hero-detail"]')).toBeFocused();
});

test('keeps the remote inside the episode drawer and restores focus', async ({page}) => {
  await page.route('https://media.example/**', route => route.abort());
  await page.goto('/');
  await page.locator('[data-focus-id="hero-play"]').click();
  await page.locator('[data-focus-id="player-episodes"]').click();
  await expect(page.locator('[data-focus-id="drawer-ep-0"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-focus-id="drawer-ep-1"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-focus-id="player-episodes"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-focus-id="hero-play"]')).toBeFocused();
});
test('reports an unavailable API instead of playing unrelated demo content', async ({page}) => {
  await page.route('**/api/v1/tv/home', route => route.fulfill({status: 503, json: {message: 'Unavailable'}}));
  await page.route('https://phimapi.com/**', route => route.abort());
  await page.route('https://phim.nguonc.com/**', route => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'Không thể mở FlexPhim TV'})).toBeVisible();
  await expect(page.locator('video')).toHaveCount(0);
});
test('creates a device code without asking for the web password on TV', async ({page}) => {
  await page.route('**/api/v1/tv/device/start', route => route.fulfill({json: {data: {deviceCode: 'a'.repeat(64), userCode: 'AB12CD34', verificationUri: 'https://flexphim.top/tv/activate', interval: 5}}}));
  await page.goto('/');
  await page.getByRole('button', {name: 'Tài khoản cá nhân'}).click();
  await expect(page.getByText('AB12CD34', {exact: true})).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-focus-id="nav-profile"]')).toBeFocused();
});
test('captures the black FlexPhim TV home', async ({page}, testInfo) => {
  await page.goto('/');
  await expect(page.getByAltText('FlexPhim', {exact: true})).toBeVisible();
  await page.screenshot({path: testInfo.outputPath('flexphim-tv.png'), fullPage: false});
});
