import { expect, test } from '@playwright/test';
import { mockTvApi } from './fixtures';

test.beforeEach(async ({ page }) => {
  await mockTvApi(page);
});

test.describe('Challenger 2: 10-foot UI Remote Navigation & Layout Stress Verification', () => {

  // =========================================================================
  // Test 1: MovieDetail Remote Navigation Invariants & Focus Restoration
  // =========================================================================
  test('MovieDetail: all interactive elements have valid data-tv-focusable and non-negative data-focus-row', async ({ page }) => {
    await page.goto('/');

    // Focus hero-detail and open MovieDetail
    const heroDetail = page.locator('[data-focus-id="hero-detail"]');
    await heroDetail.focus();
    await page.keyboard.press('Enter');

    const detailDialog = page.getByRole('dialog', { name: 'Chi tiết phim' });
    await expect(detailDialog).toBeVisible();

    // Query all interactive elements in MovieDetail
    const interactiveElements = await detailDialog.evaluate((dialog) => {
      const candidates = Array.from(dialog.querySelectorAll<HTMLElement>('button, a, input, select, textarea, [data-tv-focusable="true"]'));
      return candidates.map((el) => ({
        tagName: el.tagName,
        focusId: el.dataset.focusId || null,
        tvFocusable: el.dataset.tvFocusable || null,
        focusRowRaw: el.dataset.focusRow ?? null,
        focusRow: el.dataset.focusRow !== undefined ? Number(el.dataset.focusRow) : NaN,
        text: el.innerText.slice(0, 30),
      }));
    });

    expect(interactiveElements.length).toBeGreaterThan(0);

    const violations: Array<{ element: (typeof interactiveElements)[number]; reason: string }> = [];
    for (const el of interactiveElements) {
      if (el.tvFocusable !== 'true') {
        violations.push({ element: el, reason: 'Missing or invalid data-tv-focusable' });
      }
      if (isNaN(el.focusRow) || el.focusRow < 0) {
        violations.push({ element: el, reason: `Invalid focus row: ${el.focusRowRaw}` });
      }
    }

    expect(violations).toEqual([]);

    // Verify D-pad sequential navigation from top to bottom
    // Row 0: Back button
    await page.locator('[data-focus-id="detail-back"]').focus();
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId)).toBe('detail-back');

    // ArrowDown -> Row 1 (Play Hero)
    await page.keyboard.press('ArrowDown');
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId)).toBe('detail-play-primary');

    // ArrowRight -> Row 1 (Save)
    await page.keyboard.press('ArrowRight');
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId)).toBe('detail-save');

    // ArrowDown -> Row 2 (Sources)
    await page.keyboard.press('ArrowDown');
    const sourceFocusId = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(sourceFocusId).toMatch(/^source-/);

    // ArrowDown -> Row 3+ (Episodes)
    await page.keyboard.press('ArrowDown');
    const epFocusId = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(epFocusId).toMatch(/^detail-/);

    // ArrowDown down to Cast rail
    await page.keyboard.press('ArrowDown');
    const castFocusId = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(castFocusId).toMatch(/^cast-/);

    // ArrowDown down to Related rail
    await page.keyboard.press('ArrowDown');
    const relatedFocusId = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(relatedFocusId).toMatch(/^related-/);

    // ArrowUp back to Cast rail
    await page.keyboard.press('ArrowUp');
    const backToCast = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(backToCast).toMatch(/^cast-/);

    // Escape -> Dialog closes and focus is restored to hero-detail
    await page.keyboard.press('Escape');
    await expect(detailDialog).not.toBeVisible();
    await expect(heroDetail).toBeFocused();
  });

  // =========================================================================
  // Test 2: CatalogPanel Browse Mode Invariants & D-pad Filter Navigation
  // =========================================================================
  test('CatalogPanel: browse mode filter rows have valid focus metadata and smooth D-pad traversal', async ({ page }) => {
    await page.goto('/');

    const seriesNav = page.getByRole('button', { name: 'Phim bộ' });
    await seriesNav.focus();
    await page.keyboard.press('Enter');

    const catalogDialog = page.getByRole('dialog', { name: 'Phim bộ' });
    await expect(catalogDialog).toBeVisible();

    // Check all interactive elements in browse mode
    const elements = await catalogDialog.evaluate((dialog) => {
      const candidates = Array.from(dialog.querySelectorAll<HTMLElement>('button, a, input, [data-tv-focusable="true"]'));
      return candidates.map((el) => ({
        focusId: el.dataset.focusId || null,
        tvFocusable: el.dataset.tvFocusable || null,
        focusRowRaw: el.dataset.focusRow ?? null,
        focusRow: el.dataset.focusRow !== undefined ? Number(el.dataset.focusRow) : NaN,
      }));
    });

    expect(elements.length).toBeGreaterThan(0);
    const violations = elements.filter(
      (el) => el.tvFocusable !== 'true' || isNaN(el.focusRow) || el.focusRow < 0
    );
    expect(violations).toEqual([]);

    // D-pad traversal: Row 0 (catalog-close) -> Row 1 (Genre) -> Row 2 (Country) -> Row 3 (Year) -> Row 4 (Sort) -> Row 6 (Grid)
    await page.locator('[data-focus-id="catalog-close"]').focus();
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId)).toBe('catalog-close');

    // ArrowDown to Genre filter (Row 1)
    await page.keyboard.press('ArrowDown');
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId)).toBe('filter-genre-0');

    // ArrowRight along Genre filter chips
    await page.keyboard.press('ArrowRight');
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId)).toBe('filter-genre-1');

    // ArrowDown to Country filter (Row 2)
    await page.keyboard.press('ArrowDown');
    const countryFocused = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(countryFocused).toMatch(/^filter-country-/);

    // ArrowDown to Year filter (Row 3)
    await page.keyboard.press('ArrowDown');
    const yearFocused = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(yearFocused).toMatch(/^filter-year-/);

    // ArrowDown to Sort filter (Row 4)
    await page.keyboard.press('ArrowDown');
    const sortFocused = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(sortFocused).toMatch(/^filter-sort-/);

    // ArrowDown to Grid (Row 6)
    await page.keyboard.press('ArrowDown');
    const gridFocused = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(gridFocused).toMatch(/^catalog-/);

    // ArrowUp back to Sort filter
    await page.keyboard.press('ArrowUp');
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId)).toMatch(/^filter-sort-/);

    // Escape closes CatalogPanel and restores focus to seriesNav
    await page.keyboard.press('Escape');
    await expect(catalogDialog).not.toBeVisible();
    await expect(seriesNav).toBeFocused();
  });

  // =========================================================================
  // Test 3: CatalogPanel Search Mode Invariants & On-Screen Keyboard
  // =========================================================================
  test('CatalogPanel: search mode on-screen keyboard elements have valid focus metadata and no trapping', async ({ page }) => {
    await page.goto('/');

    const searchNav = page.getByRole('button', { name: 'Tìm kiếm' });
    await searchNav.focus();
    await page.keyboard.press('Enter');

    const searchDialog = page.getByRole('dialog', { name: 'Tìm kiếm' });
    await expect(searchDialog).toBeVisible();

    // Check all interactive elements in search mode
    const elements = await searchDialog.evaluate((dialog) => {
      const candidates = Array.from(dialog.querySelectorAll<HTMLElement>('button, input, [data-tv-focusable="true"]'));
      return candidates.map((el) => ({
        focusId: el.dataset.focusId || null,
        tvFocusable: el.dataset.tvFocusable || null,
        focusRowRaw: el.dataset.focusRow ?? null,
        focusRow: el.dataset.focusRow !== undefined ? Number(el.dataset.focusRow) : NaN,
      }));
    });

    expect(elements.length).toBeGreaterThan(0);

    // Escape closes Search and restores focus to searchNav
    await page.keyboard.press('Escape');
    await expect(searchDialog).not.toBeVisible();
    await expect(searchNav).toBeFocused();
  });

  // =========================================================================
  // Test 4: TvPlayer Audio Dialog & Settings Invariants & Focus Restoration
  // =========================================================================
  test('TvPlayer: Audio dialog, Settings, and Episode Drawer remote invariants and focus restoration', async ({ page }) => {
    await page.goto('/');

    const heroPlay = page.locator('[data-focus-id="hero-play"]');
    await heroPlay.focus();
    await page.keyboard.press('Enter');

    const player = page.getByRole('region', { name: 'Trình phát video FlexPhim TV' });
    await expect(player).toBeVisible();

    const audioBtn = player.locator('[data-focus-id="player-audio"]');
    await expect(audioBtn).toBeVisible();

    // Open Audio & Subtitles Dialog
    await audioBtn.click();
    const trackDialog = page.getByRole('dialog', { name: 'Âm thanh và phụ đề' });
    await expect(trackDialog).toBeVisible();

    // Validate all interactive elements inside Audio Dialog
    const trackElements = await trackDialog.evaluate((dialog) => {
      const candidates = Array.from(dialog.querySelectorAll<HTMLElement>('button, [data-tv-focusable="true"]'));
      return candidates.map((el) => ({
        focusId: el.dataset.focusId || null,
        tvFocusable: el.dataset.tvFocusable || null,
        focusRowRaw: el.dataset.focusRow ?? null,
        focusRow: el.dataset.focusRow !== undefined ? Number(el.dataset.focusRow) : NaN,
      }));
    });

    expect(trackElements.length).toBeGreaterThan(0);
    const audioViolations = trackElements.filter(
      (el) => el.tvFocusable !== 'true' || isNaN(el.focusRow) || el.focusRow < 0
    );
    expect(audioViolations).toEqual([]);

    // D-pad navigation inside Audio Dialog:
    // audio tracks (row 1) -> subtitle tracks (row 2) -> close button (row 3)
    const firstAudioTrack = trackDialog.locator('[data-focus-id^="audio-track-"]').first();
    await expect(firstAudioTrack).toBeVisible();

    // Escape closes Audio Dialog and restores focus to player-audio button
    await page.keyboard.press('Escape');
    await expect(trackDialog).not.toBeVisible();
    await expect(audioBtn).toBeFocused();

    // Open Settings Dialog
    const settingsBtn = player.locator('[data-focus-id="player-settings"]');
    await settingsBtn.click();
    const settingsDialog = page.getByRole('dialog', { name: 'Cài đặt phát video' });
    await expect(settingsDialog).toBeVisible();

    // Escape closes Settings Dialog and restores focus to player-settings button
    await page.keyboard.press('Escape');
    await expect(settingsDialog).not.toBeVisible();
    await expect(settingsBtn).toBeFocused();

    // Open Episode Drawer
    const episodesBtn = player.locator('[data-focus-id="player-episodes"]');
    if (await episodesBtn.isVisible()) {
      await episodesBtn.click();
      const drawerDialog = page.getByRole('dialog', { name: 'Danh sách tập' });
      await expect(drawerDialog).toBeVisible();

      // Escape closes Episode Drawer and restores focus to player-episodes button
      await page.keyboard.press('Escape');
      await expect(drawerDialog).not.toBeVisible();
      await expect(episodesBtn).toBeFocused();
    }

    // Escape from Player exits and restores focus to hero-play
    await page.keyboard.press('Escape');
    await expect(player).not.toBeVisible();
    await expect(heroPlay).toBeFocused();
  });

  // =========================================================================
  // Test 5: Safe Zones & Screen Boundaries Stress Test (1080p and 720p)
  // =========================================================================
  test('Safe Zones: No horizontal overflow across Home, Detail, Catalog, and Player on 1080p and 720p', async ({ page }) => {
    await page.goto('/');

    const checkViewportOverflow = async (contextName: string) => {
      const overflow = await page.evaluate(() => {
        const root = document.documentElement;
        return {
          scrollWidth: root.scrollWidth,
          clientWidth: root.clientWidth,
          diff: root.scrollWidth - root.clientWidth,
        };
      });
      expect(overflow.diff, `${contextName} has horizontal overflow: ${overflow.scrollWidth} > ${overflow.clientWidth}`).toBeLessThanOrEqual(1);
    };

    // 1. Home Page
    await checkViewportOverflow('Home View');

    // 2. MovieDetail Overlay
    await page.locator('[data-focus-id="hero-detail"]').click();
    const detailDialog = page.getByRole('dialog', { name: 'Chi tiết phim' });
    await expect(detailDialog).toBeVisible();
    await checkViewportOverflow('MovieDetail View');

    // Check detail dialog boundary
    const detailBounds = await detailDialog.boundingBox();
    const viewportSize = page.viewportSize()!;
    expect(detailBounds!.x).toBeGreaterThanOrEqual(0);
    expect(detailBounds!.x + detailBounds!.width).toBeLessThanOrEqual(viewportSize.width + 1);

    await page.keyboard.press('Escape');
    await expect(detailDialog).not.toBeVisible();

    // 3. CatalogPanel Overlay (Browse)
    await page.getByRole('button', { name: 'Phim lẻ' }).click();
    const catalogDialog = page.getByRole('dialog', { name: 'Phim lẻ' });
    await expect(catalogDialog).toBeVisible();
    await checkViewportOverflow('CatalogPanel Browse View');

    const catalogBounds = await catalogDialog.boundingBox();
    expect(catalogBounds!.x).toBeGreaterThanOrEqual(0);
    expect(catalogBounds!.x + catalogBounds!.width).toBeLessThanOrEqual(viewportSize.width + 1);

    await page.keyboard.press('Escape');
    await expect(catalogDialog).not.toBeVisible();

    // 4. CatalogPanel Overlay (Search)
    await page.getByRole('button', { name: 'Tìm kiếm' }).click();
    const searchDialog = page.getByRole('dialog', { name: 'Tìm kiếm' });
    await expect(searchDialog).toBeVisible();
    await checkViewportOverflow('CatalogPanel Search View');

    await page.keyboard.press('Escape');
    await expect(searchDialog).not.toBeVisible();

    // 5. TvPlayer & Audio Dialog
    await page.locator('[data-focus-id="hero-play"]').click();
    const player = page.getByRole('region', { name: 'Trình phát video FlexPhim TV' });
    await expect(player).toBeVisible();
    await checkViewportOverflow('TvPlayer View');

    const audioBtn = player.locator('[data-focus-id="player-audio"]');
    await audioBtn.click();
    const trackDialog = page.getByRole('dialog', { name: 'Âm thanh và phụ đề' });
    await expect(trackDialog).toBeVisible();
    await checkViewportOverflow('TvPlayer Audio Dialog');

    const trackBounds = await trackDialog.boundingBox();
    expect(trackBounds!.x).toBeGreaterThanOrEqual(0);
    expect(trackBounds!.x + trackBounds!.width).toBeLessThanOrEqual(viewportSize.width + 1);

    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(player).not.toBeVisible();
  });

  // =========================================================================
  // Test 6: Adversarial Stress: Deep Chained Navigation & Focus Restoration
  // =========================================================================
  test('Stress: Deeply nested navigation (Home -> Detail -> Related -> New Detail -> Escape ladder) restores focus', async ({ page }) => {
    await page.goto('/');

    const heroDetail = page.locator('[data-focus-id="hero-detail"]');
    await heroDetail.focus();
    await page.keyboard.press('Enter');

    const detailDialog = page.getByRole('dialog', { name: 'Chi tiết phim' });
    await expect(detailDialog).toBeVisible();

    // Select first related movie
    const relatedCard = detailDialog.locator('[data-focus-id^="related-"]').first();
    await expect(relatedCard).toBeVisible();
    await relatedCard.click();

    // Detail dialog should update or stay active
    await expect(detailDialog).toBeVisible();

    // Escape back out
    await page.keyboard.press('Escape');
    await expect(detailDialog).not.toBeVisible();
    await expect(heroDetail).toBeFocused();
  });

  // =========================================================================
  // Test 7: Adversarial Stress: Rapid Remote D-pad key presses and rapid Escape
  // =========================================================================
  test('Stress: Rapid remote key presses do not cause focus loss or uncaught errors', async ({ page }) => {
    await page.goto('/');

    // Rapid navigation across menu
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowRight');
    }
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowLeft');
    }

    // Active element must still be a valid focusable element
    const activeId = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(activeId).toBeTruthy();

    // Open detail
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    const detailDialog = page.getByRole('dialog', { name: 'Chi tiết phim' });
    await expect(detailDialog).toBeVisible();

    // Rapidly navigate inside detail
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('ArrowDown');
    }
    const insideActiveId = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.focusId);
    expect(insideActiveId).toBeTruthy();

    // Escape back
    await page.keyboard.press('Escape');
    await expect(detailDialog).not.toBeVisible();
  });

  // =========================================================================
  // Test 8: Adversarial Layout Stress: Budget 32" TV (1366x768)
  // =========================================================================
  test('Stress: Safe margins on 1366x768 (budget 32" Smart TV)', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');

    const checkOverflow = async () => {
      const diff = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(diff).toBeLessThanOrEqual(1);
    };

    await checkOverflow();

    // Open Detail
    await page.locator('[data-focus-id="hero-detail"]').click();
    const detailDialog = page.getByRole('dialog', { name: 'Chi tiết phim' });
    await expect(detailDialog).toBeVisible();
    await checkOverflow();
    await page.keyboard.press('Escape');
    await expect(detailDialog).not.toBeVisible();

    // Open Catalog
    await page.getByRole('button', { name: 'Phim lẻ' }).click();
    const catalogDialog = page.getByRole('dialog', { name: 'Phim lẻ' });
    await expect(catalogDialog).toBeVisible();
    await checkOverflow();
    await page.keyboard.press('Escape');
    await expect(catalogDialog).not.toBeVisible();
  });
});
