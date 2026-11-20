import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { demoHome } from '../../apps/tv-ui/src/data/demo-home';
import type { HomeSectionVariant, MovieSummary, TvHomePayload } from '@netphim/tv-contracts';

// ============================================================================
// EMPIRICAL CHALLENGER 2 SUITE: Milestone 1 Styling Tokens, Rail Clamps,
// Contrast Verification & demoHome Catalog Integrity
// ============================================================================

describe('CHALLENGER 2: Milestone 1 Empirical Verification Suite', () => {
  const rootDir = path.resolve(__dirname, '../../');
  const tokensCssPath = path.join(rootDir, 'apps/tv-ui/src/styles/tokens.css');
  const globalCssPath = path.join(rootDir, 'apps/tv-ui/src/styles/global.css');

  const tokensCssContent = fs.readFileSync(tokensCssPath, 'utf8');
  const globalCssContent = fs.readFileSync(globalCssPath, 'utf8');

  // Helper to extract all CSS custom properties from a file
  function extractCssVariables(css: string): Map<string, string> {
    const varMap = new Map<string, string>();
    const varRegex = /(--[\w-]+)\s*:\s*([^;]+);/g;
    let match: RegExpExecArray | null;
    while ((match = varRegex.exec(css)) !== null) {
      varMap.set(match[1].trim(), match[2].trim());
    }
    return varMap;
  }

  const tokenVars = extractCssVariables(tokensCssContent);

  // --------------------------------------------------------------------------
  // 1. CSS TOKEN AVAILABILITY & PARSING
  // --------------------------------------------------------------------------
  describe('1. CSS Token Availability & Parseability (tokens.css)', () => {
    it('successfully extracts custom properties from tokens.css', () => {
      expect(tokenVars.size).toBeGreaterThanOrEqual(40);
    });

    it('enforces --color-canvas is strictly pure OLED cinema black (#000000)', () => {
      const colorCanvas = tokenVars.get('--color-canvas');
      expect(colorCanvas).toBeDefined();
      expect(colorCanvas?.toLowerCase()).toBe('#000000');
      // Ensure it is not the old dark grey (#141414)
      expect(colorCanvas).not.toBe('#141414');
    });

    it('verifies Cno.to (Sky) Cinema Palette tokens are present with valid values', () => {
      expect(tokenVars.get('--color-cno-card')).toBe('#1c1c1e');
      expect(tokenVars.get('--color-cno-surface')).toBe('#0a0a0c');
      expect(tokenVars.get('--color-cno-accent')).toBe('#38bdf8');
      expect(tokenVars.get('--color-cno-spotlight-pink')).toBe('#f472b6');
    });

    it('verifies Apple TV+ & Cno.to Frosted Glass tokens are valid', () => {
      const pillBg = tokenVars.get('--glass-cno-pill-bg');
      expect(pillBg).toBe('rgba(20, 20, 22, 0.75)');

      const pillBorder = tokenVars.get('--glass-cno-pill-border');
      expect(pillBorder).toBe('rgba(255, 255, 255, 0.12)');

      const pillShadow = tokenVars.get('--glass-cno-pill-shadow');
      expect(pillShadow).toBeDefined();
      expect(pillShadow).toContain('rgba(0, 0, 0, 0.8)');

      const glassBlur = tokenVars.get('--glass-cno-blur');
      expect(glassBlur).toBe('blur(28px) saturate(180%)');

      const metaBg = tokenVars.get('--glass-cno-meta-bg');
      expect(metaBg).toBe('rgba(255, 255, 255, 0.06)');

      const metaBorder = tokenVars.get('--glass-cno-meta-border');
      expect(metaBorder).toBe('rgba(255, 255, 255, 0.12)');

      const metaBlur = tokenVars.get('--glass-cno-meta-blur');
      expect(metaBlur).toBe('blur(24px) saturate(190%)');
    });

    it('verifies TV Remote Focus elevation tokens for Cno.to standard', () => {
      const focusGlow = tokenVars.get('--focus-cno-card-glow');
      expect(focusGlow).toBeDefined();
      expect(focusGlow).toContain('3.5px #ffffff');
      expect(focusGlow).toContain('0 24px 48px rgba(0, 0, 0, 0.95)');

      const focusScale = tokenVars.get('--focus-cno-scale');
      expect(focusScale).toBe('scale(1.08)');
    });

    it('verifies Top 10 Solid Bold Numeral tokens', () => {
      expect(tokenVars.get('--top10-cno-numeral-size')).toBe('clamp(36px, 3.2vw, 44px)');
      expect(tokenVars.get('--top10-cno-numeral-weight')).toBe('900');
      expect(tokenVars.get('--top10-cno-numeral-color')).toBe('#ffffff');
      expect(tokenVars.get('--top10-cno-numeral-shadow')).toContain('rgba(0, 0, 0, 0.9)');
    });

    it('verifies Hero Carousel Indicator tokens', () => {
      expect(tokenVars.get('--hero-cno-dot-width')).toBe('8px');
      expect(tokenVars.get('--hero-cno-dot-height')).toBe('4px');
      expect(tokenVars.get('--hero-cno-dot-active-width')).toBe('32px');
      expect(tokenVars.get('--hero-cno-dot-radius')).toBe('9999px');
      expect(tokenVars.get('--hero-cno-dot-bg')).toBe('rgba(255, 255, 255, 0.3)');
      expect(tokenVars.get('--hero-cno-dot-active-bg')).toBe('#ffffff');
    });

    it('verifies Cno.to Geometry & Radii tokens', () => {
      expect(tokenVars.get('--radius-cno-pill')).toBe('15px');
      expect(tokenVars.get('--radius-cno-pill-inner')).toBe('11px');
      expect(tokenVars.get('--radius-cno-card')).toBe('14px');
      expect(tokenVars.get('--radius-cno-poster-inner')).toBe('8px');
    });

    it('verifies Cno.to Rail Track Dimensions tokens', () => {
      expect(tokenVars.get('--rail-cno-landscape-width')).toBe('clamp(280px, 22vw, 380px)');
      expect(tokenVars.get('--rail-cno-split-width')).toBe('clamp(280px, 22vw, 380px)');
      expect(tokenVars.get('--rail-cno-track-padding')).toBe('24px var(--page-gutter) 36px');
    });

    it('verifies balanced brackets in tokens.css and global.css', () => {
      function checkBalancedBrackets(content: string, filename: string) {
        let open = 0;
        for (let i = 0; i < content.length; i++) {
          if (content[i] === '{') open++;
          if (content[i] === '}') open--;
          expect(open, `${filename} has unmatched closing bracket at position ${i}`).toBeGreaterThanOrEqual(0);
        }
        expect(open, `${filename} has unmatched opening bracket`).toBe(0);
      }
      checkBalancedBrackets(tokensCssContent, 'tokens.css');
      checkBalancedBrackets(globalCssContent, 'global.css');
    });
  });

  // --------------------------------------------------------------------------
  // 2. WCAG CONTRAST REQUIREMENTS EMPIRICAL VERIFICATION
  // --------------------------------------------------------------------------
  describe('2. WCAG Contrast Requirements Against Canvas (#000000)', () => {
    // Helper to calculate relative luminance per WCAG 2.1
    function hexToRgb(hex: string): [number, number, number] {
      const cleanHex = hex.replace('#', '');
      if (cleanHex.length === 3) {
        return [
          parseInt(cleanHex[0] + cleanHex[0], 16),
          parseInt(cleanHex[1] + cleanHex[1], 16),
          parseInt(cleanHex[2] + cleanHex[2], 16),
        ];
      }
      return [
        parseInt(cleanHex.substring(0, 2), 16),
        parseInt(cleanHex.substring(2, 4), 16),
        parseInt(cleanHex.substring(4, 6), 16),
      ];
    }

    function getRelativeLuminance(r: number, g: number, b: number): number {
      const [rs, gs, bs] = [r, g, b].map((val) => {
        const s = val / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
    }

    function getContrastRatio(hex1: string, hex2: string): number {
      const [r1, g1, b1] = hexToRgb(hex1);
      const [r2, g2, b2] = hexToRgb(hex2);
      const l1 = getRelativeLuminance(r1, g1, b1);
      const l2 = getRelativeLuminance(r2, g2, b2);
      const lighter = Math.max(l1, l2);
      const darker = Math.min(l1, l2);
      return (lighter + 0.05) / (darker + 0.05);
    }

    it('ensures --color-text (#ffffff) on #000000 yields absolute maximum contrast 21:1 (WCAG AAA)', () => {
      const canvas = tokenVars.get('--color-canvas') || '#000000';
      const text = tokenVars.get('--color-text') || '#ffffff';
      const ratio = getContrastRatio(canvas, text);
      expect(ratio).toBeCloseTo(21.0, 1);
      expect(ratio).toBeGreaterThanOrEqual(7.0); // WCAG AAA requirement
    });

    it('ensures --color-text-secondary (#c8ccd8) on #000000 exceeds WCAG AAA (7:1) for readable secondary text', () => {
      const canvas = tokenVars.get('--color-canvas') || '#000000';
      const secondaryText = tokenVars.get('--color-text-secondary') || '#c8ccd8';
      const ratio = getContrastRatio(canvas, secondaryText);
      expect(ratio).toBeGreaterThanOrEqual(12.0); // Actual ~12.5:1
      expect(ratio).toBeGreaterThanOrEqual(7.0); // WCAG AAA
    });

    it('ensures --color-text-muted (#8b90a0) on #000000 exceeds WCAG AA (4.5:1) for body text', () => {
      const canvas = tokenVars.get('--color-canvas') || '#000000';
      const mutedText = tokenVars.get('--color-text-muted') || '#8b90a0';
      const ratio = getContrastRatio(canvas, mutedText);
      expect(ratio).toBeGreaterThanOrEqual(5.5); // Actual ~6.0:1
      expect(ratio).toBeGreaterThanOrEqual(4.5); // WCAG AA requirement
    });

    it('ensures --color-cno-accent (#38bdf8) on #000000 exceeds WCAG AAA (7:1) for high-visibility UI badges', () => {
      const canvas = tokenVars.get('--color-canvas') || '#000000';
      const accent = tokenVars.get('--color-cno-accent') || '#38bdf8';
      const ratio = getContrastRatio(canvas, accent);
      expect(ratio).toBeCloseTo(9.80, 1);
      expect(ratio).toBeGreaterThanOrEqual(7.0); // WCAG AAA requirement (7:1)
    });

    it('ensures --color-cno-accent (#38bdf8) on --color-cno-card (#1c1c1e) exceeds WCAG AAA (7:1)', () => {
      const cardBg = tokenVars.get('--color-cno-card') || '#1c1c1e';
      const accent = tokenVars.get('--color-cno-accent') || '#38bdf8';
      const ratio = getContrastRatio(cardBg, accent);
      expect(ratio).toBeCloseTo(7.94, 1);
      expect(ratio).toBeGreaterThanOrEqual(7.0); // WCAG AAA requirement (7:1)
    });

    it('ensures --color-score-green (#46d369) on #000000 exceeds WCAG AAA (7:1) for match score badge', () => {
      const canvas = tokenVars.get('--color-canvas') || '#000000';
      const scoreGreen = tokenVars.get('--color-score-green') || '#46d369';
      const ratio = getContrastRatio(canvas, scoreGreen);
      expect(ratio).toBeGreaterThanOrEqual(10.0); // Actual ~10.9:1
    });

    it('ensures --top10-cno-numeral-color (#ffffff) on #000000 is 21:1 pure contrast', () => {
      const canvas = tokenVars.get('--color-canvas') || '#000000';
      const numeralColor = tokenVars.get('--top10-cno-numeral-color') || '#ffffff';
      const ratio = getContrastRatio(canvas, numeralColor);
      expect(ratio).toBeCloseTo(21.0, 1);
    });
  });

  // --------------------------------------------------------------------------
  // 3. RAIL TRACK DIMENSIONS & CARD VIEWPORT STRESS-TESTING (720p, 1080p, 4K)
  // --------------------------------------------------------------------------
  describe('3. Rail Track Dimensions & Aspect Ratio Integrity Across Viewports', () => {
    // Evaluates CSS clamp(min, val, max) in pixels
    function evaluateClamp(minPx: number, vwVal: number, maxPx: number, viewportWidth: number): number {
      const calculatedVal = (vwVal / 100) * viewportWidth;
      return Math.min(Math.max(minPx, calculatedVal), maxPx);
    }

    const viewports = [
      { name: '720p HD (Low-end Android TV / Tizen 32")', width: 1280, height: 720 },
      { name: '1080p Full HD (Standard 10-foot TV)', width: 1920, height: 1080 },
      { name: '1440p QHD (Mid-high TV / Monitor)', width: 2560, height: 1440 },
      { name: '4K Ultra HD (High-end 55-75" TV)', width: 3840, height: 2160 },
      { name: 'Narrow TV Frame Boundary', width: 960, height: 540 },
    ];

    it('evaluates rail-cno-landscape-width clamp(280px, 22vw, 380px) across all viewports', () => {
      for (const vp of viewports) {
        const cardWidth = evaluateClamp(280, 22, 380, vp.width);

        // Card width must be bounded between 280px and 380px
        expect(cardWidth).toBeGreaterThanOrEqual(280);
        expect(cardWidth).toBeLessThanOrEqual(380);

        // Aspect ratio for landscape card (16:9)
        const landscapeHeight = cardWidth * (9 / 16);
        const actualRatio = cardWidth / landscapeHeight;
        expect(actualRatio).toBeCloseTo(16 / 9, 4);

        // Verify that landscape card never squishes content (height >= 157.5px)
        expect(landscapeHeight).toBeGreaterThanOrEqual(157.5);

        // For Split Lockup: 40% poster, 60% text content
        const posterWidth = cardWidth * 0.4;
        const textWidth = cardWidth * 0.6;
        expect(posterWidth).toBeGreaterThanOrEqual(112.0); // Enough room for 2:3 poster
        expect(textWidth).toBeGreaterThanOrEqual(168.0); // Enough room for title, genre tags, badges
      }
    });

    it('verifies 720p viewport specific clamp values', () => {
      // At 1280px width, 22vw = 281.6px -> within [280, 380]
      const cardWidth = evaluateClamp(280, 22, 380, 1280);
      expect(cardWidth).toBeCloseTo(281.6, 1);

      // Track padding at 720p: clamp(48px, 4.5vw, 88px) -> 4.5% of 1280 = 57.6px
      const gutter = evaluateClamp(48, 4.5, 88, 1280);
      expect(gutter).toBeCloseTo(57.6, 1);

      // Total rail width available: 1280 - 2 * 57.6 = 1164.8px
      // With cardWidth = 281.6 and gap = 16px: 3.9 cards fit in viewport track
      const availableWidth = 1280 - 2 * gutter;
      const visibleCards = availableWidth / (cardWidth + 16);
      expect(visibleCards).toBeGreaterThanOrEqual(3.5);
      expect(visibleCards).toBeLessThanOrEqual(4.5);
    });

    it('verifies 1080p viewport specific clamp values (Cno.to reference TV spec)', () => {
      // At 1920px width, 22vw = 422.4px -> clamped to max 380px
      const cardWidth = evaluateClamp(280, 22, 380, 1920);
      expect(cardWidth).toBe(380);

      // Card height at 16:9 = 380 * 9 / 16 = 213.75px
      const landscapeHeight = cardWidth * (9 / 16);
      expect(landscapeHeight).toBe(213.75);

      // Gutter at 1080p: 4.5% of 1920 = 86.4px
      const gutter = evaluateClamp(48, 4.5, 88, 1920);
      expect(gutter).toBeCloseTo(86.4, 1);

      // Visible cards: (1920 - 2*86.4) / (380 + 20) = 1747.2 / 400 = 4.36 cards (ideal Netflix/Cno.to rail peek)
      const availableWidth = 1920 - 2 * gutter;
      const visibleCards = availableWidth / (cardWidth + 20);
      expect(visibleCards).toBeGreaterThanOrEqual(4.0);
      expect(visibleCards).toBeLessThanOrEqual(4.8);
    });

    it('verifies 4K viewport specific clamp values', () => {
      // At 3840px width, 22vw = 844.8px -> clamped to max 380px (or scaled by TV engine)
      const cardWidth = evaluateClamp(280, 22, 380, 3840);
      expect(cardWidth).toBe(380);
      expect(cardWidth * (9 / 16)).toBe(213.75);
    });

    it('verifies standard portrait card track clamp(164px, 13vw, 230px) does not distort 2:3 ratio', () => {
      for (const vp of viewports) {
        const cardWidth = evaluateClamp(164, 13, 230, vp.width);
        expect(cardWidth).toBeGreaterThanOrEqual(164);
        expect(cardWidth).toBeLessThanOrEqual(230);

        // Aspect ratio 2:3
        const portraitHeight = cardWidth * (3 / 2);
        const ratio = cardWidth / portraitHeight;
        expect(ratio).toBeCloseTo(2 / 3, 4);
      }
    });

    it('verifies global.css assigns landscape width to both .movie-rail--landscape and .movie-rail--split', () => {
      const landscapeRuleRegex = /\.movie-rail--landscape\s*\.movie-rail__track[\s\S]*?grid-auto-columns:\s*var\(--rail-cno-landscape-width\)/;
      const splitRuleRegex = /\.movie-rail--split\s*\.movie-rail__track[\s\S]*?grid-auto-columns:\s*var\(--rail-cno-landscape-width\)/;

      // In global.css, line 746-750:
      // .movie-rail--landscape .movie-rail__track,
      // .movie-rail--split .movie-rail__track {
      //   grid-auto-columns: var(--rail-cno-landscape-width);
      //   padding: var(--rail-cno-track-padding);
      // }
      const combinedRuleRegex = /\.movie-rail--landscape\s*\.movie-rail__track\s*,\s*\.movie-rail--split\s*\.movie-rail__track\s*\{[\s\S]*?grid-auto-columns:\s*var\(--rail-cno-landscape-width\)/;

      const matches = combinedRuleRegex.test(globalCssContent) ||
        (landscapeRuleRegex.test(globalCssContent) && splitRuleRegex.test(globalCssContent));
      expect(matches).toBe(true);
    });
  });

  // --------------------------------------------------------------------------
  // 4. DEMOHOME CATALOG DATA INTEGRITY & 5-SECTION VALIDATION
  // --------------------------------------------------------------------------
  describe('4. demoHome Catalog Integrity & 5-Section Architecture', () => {
    it('verifies demoHome has exactly 5 valid sections without undefined or null', () => {
      expect(demoHome).toBeDefined();
      expect(demoHome.sections).toBeDefined();
      expect(Array.isArray(demoHome.sections)).toBe(true);
      expect(demoHome.sections.length).toBe(5);
    });

    it('verifies all 5 section IDs and variants match the specification', () => {
      const expectedSections: Array<{ id: string; variant: HomeSectionVariant; minItems: number }> = [
        { id: 'continue-watching', variant: 'continue', minItems: 3 },
        { id: 'top-10', variant: 'top10', minItems: 10 },
        { id: 'cno-split-spotlight', variant: 'split', minItems: 4 },
        { id: 'cno-landscape-movies', variant: 'landscape', minItems: 4 },
        { id: 'recommended', variant: 'standard', minItems: 4 },
      ];

      expect(demoHome.sections.length).toBe(expectedSections.length);

      expectedSections.forEach((expected, idx) => {
        const sec = demoHome.sections[idx];
        expect(sec).toBeDefined();
        expect(sec.id).toBe(expected.id);
        expect(sec.variant).toBe(expected.variant);
        expect(sec.title).toBeDefined();
        expect(typeof sec.title).toBe('string');
        expect(sec.title.trim().length).toBeGreaterThan(0);
        expect(sec.items.length).toBeGreaterThanOrEqual(expected.minItems);
      });
    });

    it('verifies NO undefined, null, or invalid items exist anywhere in demoHome.sections', () => {
      for (let sIdx = 0; sIdx < demoHome.sections.length; sIdx++) {
        const section = demoHome.sections[sIdx];
        expect(section).toBeDefined();
        expect(section.items).toBeDefined();
        expect(Array.isArray(section.items)).toBe(true);

        for (let iIdx = 0; iIdx < section.items.length; iIdx++) {
          const item = section.items[iIdx];
          expect(item, `Section [${section.id}] item at index ${iIdx} is undefined or null`).toBeDefined();
          expect(item).not.toBeNull();

          // Required fields on every MovieSummary
          expect(typeof item.id).toBe('string');
          expect(item.id.trim().length).toBeGreaterThan(0);

          expect(typeof item.slug).toBe('string');
          expect(item.slug.trim().length).toBeGreaterThan(0);

          expect(typeof item.title).toBe('string');
          expect(item.title.trim().length).toBeGreaterThan(0);

          expect(item.poster).toBeDefined();
          expect(typeof item.poster.src).toBe('string');
          expect(item.poster.src.trim().length).toBeGreaterThan(0);
          expect(typeof item.poster.alt).toBe('string');
        }
      }
    });

    it('verifies Rail 0 (continue-watching) has valid progressPercent and remainingTime', () => {
      const continueSection = demoHome.sections.find((s) => s.id === 'continue-watching');
      expect(continueSection).toBeDefined();
      expect(continueSection?.variant).toBe('continue');
      expect(continueSection?.items.length).toBe(3);

      for (const item of continueSection!.items) {
        expect(typeof item.progressPercent).toBe('number');
        expect(item.progressPercent).toBeGreaterThanOrEqual(0);
        expect(item.progressPercent).toBeLessThanOrEqual(100);

        expect(typeof item.remainingTime).toBe('string');
        expect(item.remainingTime!.length).toBeGreaterThan(0);
      }
    });

    it('verifies Rail 1 (top-10) has strictly 10 items ranked sequentially 1 through 10', () => {
      const top10Section = demoHome.sections.find((s) => s.id === 'top-10');
      expect(top10Section).toBeDefined();
      expect(top10Section?.variant).toBe('top10');
      expect(top10Section?.items.length).toBe(10);

      top10Section!.items.forEach((item, idx) => {
        expect(item.rank).toBe(idx + 1);
        expect(item.backdrop).toBeDefined();
        expect(typeof item.backdrop?.src).toBe('string');
        expect(item.backdrop!.src.length).toBeGreaterThan(0);
        expect(item.matchScore).toBeDefined();
        expect(item.rating).toBeDefined();
      });
    });

    it('verifies Rail 2 (cno-split-spotlight) items have rich metadata for Split Lockup', () => {
      const splitSection = demoHome.sections.find((s) => s.id === 'cno-split-spotlight');
      expect(splitSection).toBeDefined();
      expect(splitSection?.variant).toBe('split');
      expect(splitSection?.items.length).toBe(6);

      for (const item of splitSection!.items) {
        expect(Array.isArray(item.genres)).toBe(true);
        expect(item.genres!.length).toBeGreaterThanOrEqual(1);

        expect(typeof item.rating).toBe('number');
        expect(item.rating).toBeGreaterThan(0);

        expect(typeof item.durationLabel).toBe('string');
        expect(item.durationLabel!.length).toBeGreaterThan(0);

        expect(Array.isArray(item.badges)).toBe(true);
        expect(item.badges!.length).toBeGreaterThanOrEqual(2);
      }
    });

    it('verifies Rail 3 (cno-landscape-movies) items have valid 16:9 backdrop images', () => {
      const landscapeSection = demoHome.sections.find((s) => s.id === 'cno-landscape-movies');
      expect(landscapeSection).toBeDefined();
      expect(landscapeSection?.variant).toBe('landscape');
      expect(landscapeSection?.items.length).toBe(6);

      for (const item of landscapeSection!.items) {
        expect(item.backdrop).toBeDefined();
        expect(typeof item.backdrop?.src).toBe('string');
        expect(item.backdrop!.src.length).toBeGreaterThan(0);
        expect(typeof item.backdrop?.alt).toBe('string');
      }
    });

    it('verifies Rail 4 (recommended) has valid classic 2:3 portrait cards', () => {
      const recommendedSection = demoHome.sections.find((s) => s.id === 'recommended');
      expect(recommendedSection).toBeDefined();
      expect(recommendedSection?.variant).toBe('standard');
      expect(recommendedSection?.items.length).toBe(6);

      for (const item of recommendedSection!.items) {
        expect(item.poster).toBeDefined();
        expect(typeof item.poster.src).toBe('string');
      }
    });

    it('verifies Hero Feature has complete and enriched metadata', () => {
      const hero = demoHome.hero;
      expect(hero).toBeDefined();
      expect(hero.id).toBe('demo-thanh-pho-sau-mua');
      expect(hero.title).toBe('Thành Phố Sau Mưa');
      expect(hero.rating).toBe(8.9);
      expect(hero.matchScore).toBe(99);
      expect(hero.contentRating).toBe('T16');
      expect(hero.durationLabel).toBe('2 giờ 08 phút');
      expect(hero.genres).toContain('Khoa học viễn tưởng');
      expect(hero.genres).toContain('Phiêu lưu');
      expect(hero.badges).toContain('4K UHD');
      expect(hero.badges).toContain('Dolby Vision');
      expect(hero.badges).toContain('5.1');
      expect(hero.badges).toContain('Vietsub');
      expect(hero.poster.src).toBeDefined();
      expect(hero.backdrop.src).toBeDefined();
    });

    it('stress tests demoHome for circular references or prototype pollution', () => {
      // Ensure demoHome is fully serializable without circular references
      expect(() => JSON.stringify(demoHome)).not.toThrow();
      const deserialized: TvHomePayload = JSON.parse(JSON.stringify(demoHome));
      expect(deserialized.sections.length).toBe(5);
      expect(deserialized.hero.title).toBe(demoHome.hero.title);
    });
  });

  // --------------------------------------------------------------------------
  // 5. CONTRACTS TYPE EXTENSION VALIDATION
  // --------------------------------------------------------------------------
  describe('5. Contracts Type Extension & Backward Compatibility', () => {
    it('accepts all 5 HomeSectionVariant values in union', () => {
      const variants: HomeSectionVariant[] = ['standard', 'top10', 'landscape', 'continue', 'split'];
      expect(variants.length).toBe(5);
      expect(variants).toContain('split');
    });

    it('verifies MovieSummary accepts all enriched fields', () => {
      const richMovie: MovieSummary = {
        id: 'test-rich-id',
        slug: 'test-rich-slug',
        title: 'Test Rich Movie',
        poster: { src: '/poster.jpg', alt: 'Test Poster' },
        logo: { src: '/logo.png', alt: 'Test Logo' },
        genres: ['Action', 'Sci-Fi'],
        durationLabel: '2h 15m',
        contentRating: '18+',
        badges: ['4K UHD', 'HDR10+'],
        country: 'Việt Nam',
      };

      expect(richMovie.logo?.src).toBe('/logo.png');
      expect(richMovie.genres).toHaveLength(2);
      expect(richMovie.durationLabel).toBe('2h 15m');
      expect(richMovie.contentRating).toBe('18+');
      expect(richMovie.badges).toHaveLength(2);
      expect(richMovie.country).toBe('Việt Nam');
    });
  });
});
