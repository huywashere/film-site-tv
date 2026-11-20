import { test, expect } from '@playwright/test';
import path from 'path';

test('capture redesigned FlexPhim TV UI/UX matching web', async ({ page }) => {
  const artifactDir = 'C:/Users/Win11/.gemini/antigravity/brain/b7813b1b-f87e-4a7c-8641-6f36f4b931e4';

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.waitForSelector('.movie-card', { timeout: 20000 });

  // Đợi hình ảnh áp phích phim tải hoàn tất
  await page.waitForFunction(() => {
    const images = Array.from(document.querySelectorAll('.movie-card img')) as HTMLImageElement[];
    return images.length > 0 && images.some(img => img.complete && img.naturalWidth > 0);
  }, { timeout: 15000 }).catch(() => {});

  await page.waitForTimeout(2000);

  // Assert all Cno.to card variants are rendered in DOM on home screen
  const top10Card = page.locator('.movie-card--top10').first();
  const splitCard = page.locator('.movie-card--split').first();
  const landscapeCard = page.locator('.movie-card--landscape').first();

  await expect(top10Card).toBeAttached({ timeout: 10000 });
  await expect(splitCard).toBeAttached({ timeout: 10000 });
  await expect(landscapeCard).toBeAttached({ timeout: 10000 });

  // 1. Chụp màn hình Home (Brand, Floating Nav, Spotlight Hero, Top 10 with colored stroke, Movie cards)
  await page.screenshot({ path: path.join(artifactDir, 'tv-redesign-01-home.png') });
  console.log('Saved tv-redesign-01-home.png');

  // Scroll to show Split Lockup and Landscape Rails and verify visibility
  await splitCard.scrollIntoViewIfNeeded();
  await expect(splitCard).toBeVisible();
  await landscapeCard.scrollIntoViewIfNeeded();
  await expect(landscapeCard).toBeVisible();
  await page.screenshot({ path: path.join(artifactDir, 'tv-redesign-01b-cno-rails.png') });
  console.log('Saved tv-redesign-01b-cno-rails.png');

  // 2. Mở Danh mục Phim bộ (Catalog với Filter Chips & Grid)
  const seriesNav = page.locator('.nav-button:has-text("Phim bộ")').first();
  await seriesNav.click();
  await page.waitForSelector('.tv-filter-chips, .tv-catalog-grid', { timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(artifactDir, 'tv-redesign-02-catalog.png') });
  console.log('Saved tv-redesign-02-catalog.png');

  // Đóng Catalog
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // 3. Mở chi tiết phim đầu tiên
  const firstCard = page.locator('.movie-card').first();
  await firstCard.click();
  await page.waitForSelector('.tv-detail-showcase, .tv-detail', { timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(artifactDir, 'tv-redesign-03-detail.png') });
  console.log('Saved tv-redesign-03-detail.png');

  // Đóng chi tiết
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // 4. Mở Tìm kiếm (On-Screen Keyboard & Filter)
  const searchBtn = page.locator('[data-focus-id="nav-search"]').first();
  await searchBtn.click();
  await page.waitForSelector('.tv-osk-container, .tv-search-layout', { timeout: 15000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(artifactDir, 'tv-redesign-04-search.png') });
  console.log('Saved tv-redesign-04-search.png');
});
