import { expect, test } from '@playwright/test';
import { mockTvApi } from './fixtures';

test.beforeEach(async ({ page }) => {
  await mockTvApi(page);
});

test.describe('FlexPhim TV Web Parity Suite (R1 - R5)', () => {
  // ==========================================
  // R1: "More Like This" / Related Movies Rail
  // ==========================================
  test('R1: renders More Like This rail in MovieDetail and allows D-pad selection', async ({ page }) => {
    await page.goto('/');
    // Open MovieDetail from Hero
    await page.locator('[data-focus-id="hero-detail"]').click();
    const detailDialog = page.getByRole('dialog', { name: 'Chi tiết phim' });
    await expect(detailDialog).toBeVisible();

    // Verify "Nội Dung Tương Tự" section is present
    const relatedSection = detailDialog.locator('.tv-related-section');
    await expect(relatedSection).toBeVisible();
    await expect(relatedSection.getByRole('heading', { name: 'Nội Dung Tương Tự' })).toBeVisible();

    // Verify related movie cards exist and are focusable
    const relatedCards = detailDialog.locator('[data-focus-id^="related-"]');
    await expect(relatedCards.first()).toBeVisible();

    // Select the first related movie card
    await relatedCards.first().click();

    // Verify detail dialog remains open with active movie content
    await expect(detailDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(detailDialog).not.toBeVisible();
  });

  // ==========================================
  // R2: Cast & Crew Information & Search Navigation
  // ==========================================
  test('R2: renders Cast & Crew avatars in MovieDetail and navigates to Search on select', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-focus-id="hero-detail"]').click();
    const detailDialog = page.getByRole('dialog', { name: 'Chi tiết phim' });
    await expect(detailDialog).toBeVisible();

    // Verify "Diễn Viên & Đạo Diễn" section is present
    const castSection = detailDialog.locator('.tv-cast-section');
    await expect(castSection).toBeVisible();
    await expect(castSection.getByRole('heading', { name: 'Diễn Viên & Đạo Diễn' })).toBeVisible();

    // Verify cast member cards are present with roles
    const castCards = detailDialog.locator('[data-focus-id^="cast-"]');
    await expect(castCards.first()).toBeVisible();

    const firstName = await castCards.first().locator('.tv-cast-name').innerText();
    expect(firstName.length).toBeGreaterThan(0);

    // Click on the first cast member -> should navigate to Catalog search
    await castCards.first().click();

    // Verify Search Catalog panel opened
    const searchDialog = page.getByRole('dialog');
    await expect(searchDialog.first()).toBeVisible();

    // Verify Search input has person's name prefilled
    const searchInput = page.locator('input[data-focus-id="search-query"]');
    await expect(searchInput).toHaveValue(firstName);

    // Escape back closes search and restores focus
    await page.keyboard.press('Escape');
    await expect(detailDialog).not.toBeVisible();
  });

  // ==========================================
  // R3: CatalogPanel Filter & Remote Navigation
  // ==========================================
  test('R3: navigates CatalogPanel filters and maintains D-pad focus flow', async ({ page }) => {
    await page.goto('/');
    // Open Catalog via Top Navigation "Phim lẻ"
    await page.getByRole('button', { name: 'Phim lẻ' }).click();

    const catalogDialog = page.getByRole('dialog', { name: 'Phim lẻ' });
    await expect(catalogDialog).toBeVisible();

    // Verify back button is focused or default focusable exists
    await expect(catalogDialog.locator('[data-focus-id="catalog-close"]')).toBeVisible();

    // Verify filter sections exist
    const filterSection = catalogDialog.locator('.tv-filter-section');
    await expect(filterSection).toBeVisible();

    // Verify genre filter chips
    const genreChips = catalogDialog.locator('[data-focus-id^="filter-genre-"]');
    expect(await genreChips.count()).toBeGreaterThan(0);

    // Verify country filter chips
    const countryChips = catalogDialog.locator('[data-focus-id^="filter-country-"]');
    expect(await countryChips.count()).toBeGreaterThan(0);

    // Test clicking a filter chip
    await genreChips.nth(1).click();
    await expect(genreChips.nth(1)).toHaveClass(/is-active/);

    // Press Escape to exit catalog
    await page.keyboard.press('Escape');
    await expect(catalogDialog).not.toBeVisible();
  });

  // ==========================================
  // R4: TvPlayer Audio & Subtitle Switcher Dialog
  // ==========================================
  test('R4: opens Audio & Subtitles dialog in TvPlayer and switches audio / subtitles', async ({ page }) => {
    await page.goto('/');
    // Play movie from hero
    await page.locator('[data-focus-id="hero-play"]').click();

    const player = page.getByRole('region', { name: 'Trình phát video FlexPhim TV' });
    await expect(player).toBeVisible();

    // Open Audio & Subtitles dialog
    const audioBtn = player.locator('[data-focus-id="player-audio"]');
    await expect(audioBtn).toBeVisible();
    await audioBtn.click();

    // Verify Audio & Subtitles dialog is visible
    const trackDialog = page.getByRole('dialog', { name: 'Âm thanh và phụ đề' });
    await expect(trackDialog).toBeVisible();

    // Verify track buttons exist
    const trackOffBtn = trackDialog.locator('[data-focus-id="track-off"]');
    await expect(trackOffBtn).toBeVisible();

    // Close track dialog with Escape
    await page.keyboard.press('Escape');
    await expect(trackDialog).not.toBeVisible();

    // Exit player
    await page.keyboard.press('Escape');
    await expect(player).not.toBeVisible();
  });

  // ==========================================
  // R5: Safe Margins, TV Layout & Full Remote Session
  // ==========================================
  test('R5: preserves safe margins and completes full remote session without layout overflow', async ({ page }) => {
    await page.goto('/');

    // Verify no horizontal overflow on home page
    const overflowHome = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflowHome).toBeLessThanOrEqual(1);

    // Open Detail
    await page.locator('[data-focus-id="hero-detail"]').click();
    const detailDialog = page.getByRole('dialog', { name: 'Chi tiết phim' });
    await expect(detailDialog).toBeVisible();

    // Verify no horizontal overflow in detail
    const overflowDetail = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflowDetail).toBeLessThanOrEqual(1);

    // Navigate to related movies and click
    const relatedCard = detailDialog.locator('[data-focus-id^="related-"]').first();
    await expect(relatedCard).toBeVisible();
    await relatedCard.click();

    // Wait for the detail view to update
    await expect(detailDialog).toBeVisible();

    // Close detail via Back button or Escape
    await page.locator('[data-focus-id="detail-back"]').click();
    await expect(detailDialog).not.toBeVisible();

    // Verify Hero is visible and ready
    await expect(page.locator('#hero-title')).toBeVisible();
  });
});
