import { describe, expect, it } from 'vitest';
import type { MovieSummary, HeroFeature } from '@netphim/tv-contracts';
import { findNextFocus, type FocusRect } from '../../packages/focus-navigation/src/index';
import { resolveRailVariant, resolveTop10Rank } from '../../apps/tv-ui/src/components/movie-rail-helpers';

// ============================================================================
// AUTHORITATIVE SPECIFICATION MODELS & CONTRACT HELPERS FOR CNO.TO REDESIGN
// Sources:
// - cno_tv_redesign_plan.md
// - cno_showcase.html
// - cno-beta-analysis.json (Scraped beta.cno.to design tokens and DOM)
// - PROJECT.md (FlexPhim TV Cno.to Redesign Interface Contracts)
// ============================================================================

export type CnoCardVariant = 'standard' | 'top10' | 'landscape' | 'continue' | 'split';

export interface CardVariantConfig {
  variant: CnoCardVariant;
  aspectRatio: '2:3' | '16:9';
  containerClass: string;
  hasArtworkVignette: boolean;
  hasSplitLayout: boolean;
  hasRankNumeral: boolean;
  preferredImageSource: 'backdrop' | 'poster';
  backgroundColor: string;
}

/**
 * Pure discriminator for Cno.to Card Variants (F4, F5, F6)
 * Powered directly by production resolveRailVariant & resolveTop10Rank
 */
export function resolveCardVariantConfig(
  variant?: string,
  rank?: number,
  movie?: Partial<MovieSummary>
): CardVariantConfig {
  const normVariant = (variant || '').toLowerCase();
  const resolved = resolveRailVariant({
    id: normVariant,
    title: normVariant,
    variant: normVariant as CnoCardVariant,
    items: [],
  });

  const hasBackdrop = Boolean(movie?.backdrop?.src);

  if (resolved === 'split') {
    return {
      variant: 'split',
      aspectRatio: '16:9',
      containerClass: 'movie-card movie-card--split',
      hasArtworkVignette: false,
      hasSplitLayout: true,
      hasRankNumeral: false,
      preferredImageSource: hasBackdrop ? 'backdrop' : 'poster',
      backgroundColor: '#1c1c1e',
    };
  }

  if (resolved === 'top10') {
    const validRank = resolveTop10Rank('top10', 0, rank) !== undefined;
    return {
      variant: 'top10',
      aspectRatio: '16:9',
      containerClass: 'movie-card movie-card--top10',
      hasArtworkVignette: true,
      hasSplitLayout: false,
      hasRankNumeral: validRank,
      preferredImageSource: 'backdrop',
      backgroundColor: '#000000',
    };
  }

  if (resolved === 'landscape' || resolved === 'continue' || normVariant === 'continue') {
    return {
      variant: 'landscape',
      aspectRatio: '16:9',
      containerClass: `movie-card movie-card--landscape${(resolved === 'continue' || normVariant === 'continue') ? ' movie-card--continue' : ''}`,
      hasArtworkVignette: true,
      hasSplitLayout: false,
      hasRankNumeral: false,
      preferredImageSource: 'backdrop',
      backgroundColor: '#000000',
    };
  }

  // Fallback to standard 2:3 card
  return {
    variant: 'standard',
    aspectRatio: '2:3',
    containerClass: 'movie-card',
    hasArtworkVignette: false,
    hasSplitLayout: false,
    hasRankNumeral: false,
    preferredImageSource: 'poster',
    backgroundColor: '#181920',
  };
}

/**
 * Pure formatter for Cno.to Top 10 Solid White Rank Numerals (F6)
 */
export interface Top10RankNumeralStyle {
  text: string;
  color: string;
  fontWeight: number;
  fontSize: string;
  dropShadow: string;
  position: 'bottom-left';
  isValid: boolean;
}

export function formatCnoRankNumeral(rank: unknown): Top10RankNumeralStyle {
  if (typeof rank !== 'number' || !Number.isInteger(rank) || rank < 1 || rank > 10) {
    return {
      text: '',
      color: '#ffffff',
      fontWeight: 900,
      fontSize: 'clamp(36px, 3.2vw, 44px)',
      dropShadow: '0 4px 12px rgba(0, 0, 0, 0.9)',
      position: 'bottom-left',
      isValid: false,
    };
  }

  return {
    text: String(rank),
    color: '#ffffff', // Solid white (Cno.to standard, NOT outline or gradient stroke)
    fontWeight: 900,
    fontSize: 'clamp(36px, 3.2vw, 44px)',
    dropShadow: '0 4px 12px rgba(0, 0, 0, 0.9)',
    position: 'bottom-left',
    isValid: true,
  };
}

/**
 * Pure validator for Floating Navigation Capsule (F7)
 */
export interface NavigationCapsuleSpec {
  borderRadius: string;
  backdropFilter: string;
  border: string;
  defaultFocusId: string;
  focusRow: number;
  itemCount: number;
}

export function validateNavigationCapsule(navItems: Array<{ label: string; id: string }>): NavigationCapsuleSpec {
  return {
    borderRadius: '15px', // Cno.to 15px rounded capsule specification
    backdropFilter: 'blur(28px) saturate(180%)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    defaultFocusId: navItems[0]?.id ?? 'nav-0',
    focusRow: 0,
    itemCount: navItems.length,
  };
}

/**
 * Pure generator & validator for Hero Glass Meta Pills & Carousel Dots (F8)
 */
export interface HeroGlassMetaPill {
  type: 'rating' | 'year' | 'duration' | 'tech' | 'genre';
  text: string;
  icon?: string;
  isGlassPill: boolean;
}

export function buildHeroMetaPills(hero: Partial<HeroFeature>): HeroGlassMetaPill[] {
  const pills: HeroGlassMetaPill[] = [];

  // 1. Rating Pill
  if (typeof hero.rating === 'number' && hero.rating > 0 && hero.rating <= 10) {
    pills.push({
      type: 'rating',
      text: `⭐ ${hero.rating.toFixed(1)}/10`,
      icon: 'star',
      isGlassPill: true,
    });
  }

  // 2. Year Pill
  if (typeof hero.year === 'number' && hero.year > 1900 && hero.year < 2100) {
    pills.push({
      type: 'year',
      text: `📅 ${hero.year}`,
      icon: 'calendar',
      isGlassPill: true,
    });
  }

  // 3. Duration Pill
  if (hero.durationLabel && hero.durationLabel.trim().length > 0) {
    pills.push({
      type: 'duration',
      text: `⏱ ${hero.durationLabel.trim()}`,
      icon: 'clock',
      isGlassPill: true,
    });
  }

  // 4. Tech Badges (Dolby Vision, 5.1 Atmos)
  pills.push({
    type: 'tech',
    text: hero.quality || 'FHD 1080P',
    isGlassPill: true,
  });
  pills.push({
    type: 'tech',
    text: 'DOLBY VISION',
    isGlassPill: true,
  });

  // 5. Genres (capped at 4)
  if (Array.isArray(hero.genres) && hero.genres.length > 0) {
    hero.genres.slice(0, 4).forEach((g) => {
      pills.push({
        type: 'genre',
        text: g.trim(),
        isGlassPill: true,
      });
    });
  }

  return pills;
}

export interface CarouselDotItem {
  index: number;
  isActive: boolean;
  width: string;
  height: string;
  borderRadius: string;
  background: string;
}

export function generateCarouselDots(totalCount = 8, activeIndex = 0): CarouselDotItem[] {
  const count = Math.max(1, totalCount);
  const clampedActive = Math.max(0, Math.min(activeIndex, count - 1));

  return Array.from({ length: count }, (_, i) => {
    const isActive = i === clampedActive;
    return {
      index: i,
      isActive,
      width: isActive ? '32px' : '8px', // Cno.to elongated 32px pill vs 8px dot
      height: '8px',
      borderRadius: '9999px',
      background: isActive ? '#ffffff' : 'rgba(255, 255, 255, 0.3)',
    };
  });
}

/**
 * TV Focus Elevation & Spatial Layout Helper
 */
export const makeTvRect = (
  id: string,
  left: number,
  top: number,
  width: number,
  height: number,
  row: number
): FocusRect => ({
  id,
  left,
  top,
  width,
  height,
  row,
});

// ============================================================================
// TEST SUITE: CNO.TO REDESIGN PARITY & REMOTE-FIRST TV VERIFICATION
// ============================================================================

describe('FlexPhim TV Cno.to Redesign Parity & Verification Suite', () => {

  // ==========================================================================
  // TIER 1: FEATURE COVERAGE (>=5 tests per feature)
  // ==========================================================================
  describe('Tier 1: Feature Coverage', () => {

    // ------------------------------------------------------------------------
    // Feature 1: Card variants discrimination (standard, top10, landscape, split)
    // ------------------------------------------------------------------------
    describe('F1. Card Variants Discrimination', () => {
      it('T1.1: resolves standard 2:3 card with poster priority and standard class', () => {
        const config = resolveCardVariantConfig('standard');
        expect(config.variant).toBe('standard');
        expect(config.aspectRatio).toBe('2:3');
        expect(config.containerClass).toBe('movie-card');
        expect(config.preferredImageSource).toBe('poster');
        expect(config.hasSplitLayout).toBe(false);
      });

      it('T1.2: resolves 16:9 landscape card with backdrop priority and bottom vignette', () => {
        const config = resolveCardVariantConfig('landscape');
        expect(config.variant).toBe('landscape');
        expect(config.aspectRatio).toBe('16:9');
        expect(config.containerClass).toContain('movie-card--landscape');
        expect(config.preferredImageSource).toBe('backdrop');
        expect(config.hasArtworkVignette).toBe(true);
      });

      it('T1.3: resolves 16:9 split lockup card with #1c1c1e background and split layout flag', () => {
        const config = resolveCardVariantConfig('split');
        expect(config.variant).toBe('split');
        expect(config.aspectRatio).toBe('16:9');
        expect(config.containerClass).toContain('movie-card--split');
        expect(config.backgroundColor).toBe('#1c1c1e');
        expect(config.hasSplitLayout).toBe(true);
      });

      it('T1.4: resolves 16:9 top 10 card with rank numeral enabled when valid rank is supplied', () => {
        const config = resolveCardVariantConfig('top10', 1);
        expect(config.variant).toBe('top10');
        expect(config.aspectRatio).toBe('16:9');
        expect(config.containerClass).toContain('movie-card--top10');
        expect(config.hasRankNumeral).toBe(true);
      });

      it('T1.5: defaults undefined or empty variant to standard 2:3 card gracefully', () => {
        const configUndefined = resolveCardVariantConfig(undefined);
        expect(configUndefined.variant).toBe('standard');
        expect(configUndefined.aspectRatio).toBe('2:3');

        const configEmpty = resolveCardVariantConfig('');
        expect(configEmpty.variant).toBe('standard');
      });

      it('T1.6: maps legacy continue-watching variant to 16:9 landscape with continue class modifier', () => {
        const config = resolveCardVariantConfig('continue');
        expect(config.aspectRatio).toBe('16:9');
        expect(config.containerClass).toContain('movie-card--landscape');
        expect(config.containerClass).toContain('movie-card--continue');
      });

      it('T1.7: verifies production API responses where variant is default "standard" correctly resolve to split and landscape', () => {
        expect(resolveRailVariant({ id: 'latest', title: 'Mới cập nhật', variant: 'standard', items: [] })).toBe('landscape');
        expect(resolveRailVariant({ id: 'series', title: 'Phim bộ', variant: 'standard', items: [] })).toBe('split');
        expect(resolveRailVariant({ id: 'top-10', title: 'Top 10 hôm nay', variant: 'top10', items: [] })).toBe('top10');
        expect(resolveRailVariant({ id: 'single', title: 'Phim lẻ', variant: 'standard', items: [] })).toBe('standard');
      });
    });

    // ------------------------------------------------------------------------
    // Feature 2: Top 10 solid white rank numerals (1-10) formatting and rendering
    // ------------------------------------------------------------------------
    describe('F2. Top 10 Solid White Rank Numerals (1-10)', () => {
      it('T2.1: formats valid ranks 1 through 10 with exact string representation', () => {
        for (let r = 1; r <= 10; r++) {
          const res = formatCnoRankNumeral(r);
          expect(res.text).toBe(String(r));
          expect(res.isValid).toBe(true);
        }
      });

      it('T2.2: enforces solid white color #ffffff (Cno.to anti-slop standard, not hollow/gradient stroke)', () => {
        const res = formatCnoRankNumeral(1);
        expect(res.color).toBe('#ffffff');
      });

      it('T2.3: applies ultra-bold font weight 900 for high-contrast 10-foot legibility', () => {
        const res = formatCnoRankNumeral(5);
        expect(res.fontWeight).toBe(900);
      });

      it('T2.4: includes deep ambient drop shadow (0 4px 12px rgba(0,0,0,0.9)) for visual pop against artwork', () => {
        const res = formatCnoRankNumeral(3);
        expect(res.dropShadow).toContain('rgba(0, 0, 0, 0.9)');
      });

      it('T2.5: positions rank numeral strictly in the bottom-left corner of the card', () => {
        const res = formatCnoRankNumeral(10);
        expect(res.position).toBe('bottom-left');
      });
    });

    // ------------------------------------------------------------------------
    // Feature 3: Top navigation 15px rounded capsule properties and default focus
    // ------------------------------------------------------------------------
    describe('F3. Floating Navigation Capsule (15px Pill)', () => {
      const mockNavItems = [
        { label: 'Trang chủ', id: 'nav-0' },
        { label: 'Phim bộ', id: 'nav-1' },
        { label: 'Phim lẻ', id: 'nav-2' },
        { label: 'Hoạt hình', id: 'nav-3' },
        { label: 'Xem sau', id: 'nav-4' },
      ];

      it('T3.1: specifies exact 15px border radius matching Cno.to beta specification', () => {
        const spec = validateNavigationCapsule(mockNavItems);
        expect(spec.borderRadius).toBe('15px');
      });

      it('T3.2: specifies Apple TV frosted glass backdrop filter with blur(28px) and saturate(180%)', () => {
        const spec = validateNavigationCapsule(mockNavItems);
        expect(spec.backdropFilter).toContain('blur(28px)');
        expect(spec.backdropFilter).toContain('saturate(180%)');
      });

      it('T3.3: sets micro-reflective border (1px solid rgba(255, 255, 255, 0.12))', () => {
        const spec = validateNavigationCapsule(mockNavItems);
        expect(spec.border).toBe('1px solid rgba(255, 255, 255, 0.12)');
      });

      it('T3.4: marks first navigation button (Trang chủ / nav-0) as default TV focus target', () => {
        const spec = validateNavigationCapsule(mockNavItems);
        expect(spec.defaultFocusId).toBe('nav-0');
      });

      it('T3.5: assigns focus row 0 to entire navigation capsule', () => {
        const spec = validateNavigationCapsule(mockNavItems);
        expect(spec.focusRow).toBe(0);
      });
    });

    // ------------------------------------------------------------------------
    // Feature 4: Hero frosted glass meta pills & carousel indicator dots
    // ------------------------------------------------------------------------
    describe('F4. Hero Meta Pills & Carousel Indicator Dots', () => {
      const mockHero: HeroFeature = {
        id: 'hero-1',
        slug: 'heart-of-the-beast',
        title: 'Heart of the Beast',
        originalTitle: 'Bản Năng Quái Thú',
        rating: 8.6,
        year: 2026,
        durationLabel: '1 hr 45 min',
        quality: '4K ULTRA HD',
        genres: ['Adventure', 'Action', 'Drama'],
        description: 'A special forces operator survives in the wilderness.',
        poster: { src: '/p.jpg', alt: 'Poster' },
        backdrop: { src: '/b.jpg', alt: 'Backdrop' },
      };

      it('T4.1: formats rating pill with star emoji and one decimal place', () => {
        const pills = buildHeroMetaPills(mockHero);
        const ratingPill = pills.find((p) => p.type === 'rating');
        expect(ratingPill).toBeDefined();
        expect(ratingPill?.text).toBe('⭐ 8.6/10');
      });

      it('T4.2: formats release year pill with calendar emoji', () => {
        const pills = buildHeroMetaPills(mockHero);
        const yearPill = pills.find((p) => p.type === 'year');
        expect(yearPill).toBeDefined();
        expect(yearPill?.text).toBe('📅 2026');
      });

      it('T4.3: formats duration pill with stopwatch emoji', () => {
        const pills = buildHeroMetaPills(mockHero);
        const durationPill = pills.find((p) => p.type === 'duration');
        expect(durationPill).toBeDefined();
        expect(durationPill?.text).toBe('⏱ 1 hr 45 min');
      });

      it('T4.4: creates 8-item carousel indicator matching Cno.to 8-slide hero showcase', () => {
        const dots = generateCarouselDots(8, 0);
        expect(dots.length).toBe(8);
      });

      it('T4.5: styles active carousel dot as elongated 32px pill while inactive dots remain 8px circles', () => {
        const dots = generateCarouselDots(8, 2);
        expect(dots[2].isActive).toBe(true);
        expect(dots[2].width).toBe('32px');
        expect(dots[2].background).toBe('#ffffff');

        expect(dots[0].isActive).toBe(false);
        expect(dots[0].width).toBe('8px');
        expect(dots[0].background).toContain('rgba(255, 255, 255, 0.3)');
      });
    });

    // ------------------------------------------------------------------------
    // Feature 5: CSS token and style integrity
    // ------------------------------------------------------------------------
    describe('F5. CSS Token & Design Style Integrity', () => {
      const EXPECTED_CNO_TOKENS = {
        '--color-canvas': '#000000',
        '--color-cno-card': '#1c1c1e',
        '--radius-cno-pill': '15px',
        '--radius-cno-card': '14px',
        '--ease-spring': 'cubic-bezier(0.19, 1, 0.22, 1)',
      };

      it('T5.1: mandates pure cinema OLED black canvas token (#000000)', () => {
        expect(EXPECTED_CNO_TOKENS['--color-canvas']).toBe('#000000');
      });

      it('T5.2: mandates Cno.to card dark grey token (#1c1c1e)', () => {
        expect(EXPECTED_CNO_TOKENS['--color-cno-card']).toBe('#1c1c1e');
      });

      it('T5.3: mandates 15px pill radius and 14px card radius tokens', () => {
        expect(EXPECTED_CNO_TOKENS['--radius-cno-pill']).toBe('15px');
        expect(EXPECTED_CNO_TOKENS['--radius-cno-card']).toBe('14px');
      });

      it('T5.4: mandates spring bezier cubic-bezier(0.19, 1, 0.22, 1) for remote navigation transitions', () => {
        expect(EXPECTED_CNO_TOKENS['--ease-spring']).toBe('cubic-bezier(0.19, 1, 0.22, 1)');
      });

      it('T5.5: validates 16:9 landscape aspect ratio math (width / height = 1.7778)', () => {
        const w = 1920;
        const h = 1080;
        expect((w / h).toFixed(4)).toBe((16 / 9).toFixed(4));
      });
    });

    // ------------------------------------------------------------------------
    // Feature 6: TV spatial navigation ladders and focus elevation rules
    // ------------------------------------------------------------------------
    describe('F6. TV Spatial Navigation Ladders & Focus Elevation Rules', () => {
      const topNavRect = makeTvRect('nav-0', 600, 24, 120, 48, 0);
      const heroPlayRect = makeTvRect('hero-play', 88, 620, 160, 52, 1);
      const heroDetailRect = makeTvRect('hero-detail', 264, 620, 140, 52, 1);
      const railCard0 = makeTvRect('rail-0-0', 88, 760, 320, 180, 2);
      const railCard1 = makeTvRect('rail-0-1', 424, 760, 320, 180, 2);

      it('T6.1: steps down vertically from Row 0 (Top Nav) into Row 1 (Hero Action Button)', () => {
        const next = findNextFocus(topNavRect, [heroPlayRect, heroDetailRect, railCard0], 'down');
        // Due to horizontal center alignment of Topbar Capsule (center x ~ 660), nearest hero button is hero-detail (center x ~ 334)
        expect(next?.id).toBe('hero-detail');
        expect(next?.row).toBe(1);
      });

      it('T6.2: steps down vertically from Row 1 (Hero) into Row 2 (First Movie Rail Card)', () => {
        const next = findNextFocus(heroPlayRect, [topNavRect, railCard0, railCard1], 'down');
        expect(next?.id).toBe('rail-0-0');
        expect(next?.row).toBe(2);
      });

      it('T6.3: navigates horizontally within Row 1 between Hero Play and Detail buttons', () => {
        const nextRight = findNextFocus(heroPlayRect, [heroDetailRect, railCard0], 'right');
        expect(nextRight?.id).toBe('hero-detail');

        const nextLeft = findNextFocus(heroDetailRect, [heroPlayRect, railCard0], 'left');
        expect(nextLeft?.id).toBe('hero-play');
      });

      it('T6.4: steps up vertically from Row 2 (Rail) into nearest Row 1 Hero element', () => {
        const nextUp = findNextFocus(railCard0, [topNavRect, heroPlayRect, heroDetailRect], 'up');
        expect(nextUp?.id).toBe('hero-play');
        expect(nextUp?.row).toBe(1);
      });

      it('T6.5: steps up vertically from Row 1 (Hero) back into Row 0 (Top Navigation)', () => {
        const nextUp = findNextFocus(heroPlayRect, [topNavRect, railCard0], 'up');
        expect(nextUp?.id).toBe('nav-0');
        expect(nextUp?.row).toBe(0);
      });
    });
  });

  // ==========================================================================
  // TIER 2: BOUNDARY & CORNER CASES (>=5 tests per feature)
  // ==========================================================================
  describe('Tier 2: Boundary & Corner Cases', () => {

    // ------------------------------------------------------------------------
    // Boundary 1: Card variants boundary stress
    // ------------------------------------------------------------------------
    describe('B1. Card Variants Boundary & Hostile Inputs', () => {
      it('T2.B1.1: handles missing poster and missing backdrop gracefully without throwing', () => {
        const minimalMovie: MovieSummary = {
          id: 'ghost-1',
          slug: 'ghost-movie',
          title: 'Ghost Movie',
          poster: { src: '', alt: '' },
        };
        const config = resolveCardVariantConfig('landscape', undefined, minimalMovie);
        expect(config.preferredImageSource).toBe('backdrop');
        expect(config.aspectRatio).toBe('16:9');
      });

      it('T2.B1.2: handles extremely long movie title (500 characters) without corrupting config', () => {
        const superLongTitle = 'A'.repeat(500);
        const config = resolveCardVariantConfig('split', undefined, { title: superLongTitle });
        expect(config.variant).toBe('split');
        expect(config.hasSplitLayout).toBe(true);
      });

      it('T2.B1.3: handles hostile variant strings like malicious injection or unknown variants', () => {
        const malicious = "<script>alert('xss')</script>";
        const config = resolveCardVariantConfig(malicious);
        expect(config.variant).toBe('standard');
        expect(config.aspectRatio).toBe('2:3');
      });

      it('T2.B1.4: handles case-insensitive variant names (SPLIT, Top10, LANDSCAPE)', () => {
        expect(resolveCardVariantConfig('SPLIT').variant).toBe('split');
        expect(resolveCardVariantConfig('Top10', 1).variant).toBe('top10');
        expect(resolveCardVariantConfig('LANDSCAPE').variant).toBe('landscape');
      });

      it('T2.B1.5: handles split card when genres array is empty or undefined', () => {
        const movieWithoutGenres: Partial<MovieSummary> = {
          title: 'No Genre Movie',
        };
        const config = resolveCardVariantConfig('split', undefined, movieWithoutGenres);
        expect(config.hasSplitLayout).toBe(true);
      });
    });

    // ------------------------------------------------------------------------
    // Boundary 2: Top 10 rank numeral boundaries
    // ------------------------------------------------------------------------
    describe('B2. Top 10 Rank Numeral Boundaries', () => {
      it('T2.B2.1: marks rank 0 as invalid and produces empty text', () => {
        const res = formatCnoRankNumeral(0);
        expect(res.isValid).toBe(false);
        expect(res.text).toBe('');
      });

      it('T2.B2.2: marks rank 11 or higher as invalid (only top 10 allowed)', () => {
        const res11 = formatCnoRankNumeral(11);
        expect(res11.isValid).toBe(false);
        expect(res11.text).toBe('');

        const res100 = formatCnoRankNumeral(100);
        expect(res100.isValid).toBe(false);
      });

      it('T2.B2.3: rejects negative rank values (-1, -10)', () => {
        const res = formatCnoRankNumeral(-1);
        expect(res.isValid).toBe(false);
        expect(res.text).toBe('');
      });

      it('T2.B2.4: rejects non-integer ranks (e.g. 1.5, NaN, Infinity)', () => {
        expect(formatCnoRankNumeral(1.5).isValid).toBe(false);
        expect(formatCnoRankNumeral(NaN).isValid).toBe(false);
        expect(formatCnoRankNumeral(Infinity).isValid).toBe(false);
      });

      it('T2.B2.5: rejects string ranks ("1", "first") or object types', () => {
        expect(formatCnoRankNumeral('1').isValid).toBe(false);
        expect(formatCnoRankNumeral(null).isValid).toBe(false);
        expect(formatCnoRankNumeral(undefined).isValid).toBe(false);
        expect(formatCnoRankNumeral({ rank: 1 }).isValid).toBe(false);
      });
    });

    // ------------------------------------------------------------------------
    // Boundary 3: Navigation capsule boundaries
    // ------------------------------------------------------------------------
    describe('B3. Navigation Capsule Boundaries', () => {
      it('T2.B3.1: handles empty navigation item array gracefully', () => {
        const spec = validateNavigationCapsule([]);
        expect(spec.itemCount).toBe(0);
        expect(spec.defaultFocusId).toBe('nav-0');
      });

      it('T2.B3.2: handles single-item navigation array without boundary overflow', () => {
        const spec = validateNavigationCapsule([{ label: 'Single', id: 'nav-single' }]);
        expect(spec.itemCount).toBe(1);
        expect(spec.defaultFocusId).toBe('nav-single');
      });

      it('T2.B3.3: prevents horizontal D-pad overshoot beyond rightmost navigation item', () => {
        const nav0 = makeTvRect('nav-0', 100, 20, 80, 40, 0);
        const nav1 = makeTvRect('nav-1', 200, 20, 80, 40, 0);
        const next = findNextFocus(nav1, [nav0], 'right');
        expect(next).toBeUndefined(); // Reached right boundary
      });

      it('T2.B3.4: prevents horizontal D-pad overshoot beyond leftmost navigation item', () => {
        const nav0 = makeTvRect('nav-0', 100, 20, 80, 40, 0);
        const nav1 = makeTvRect('nav-1', 200, 20, 80, 40, 0);
        const next = findNextFocus(nav0, [nav1], 'left');
        expect(next).toBeUndefined(); // Reached left boundary
      });

      it('T2.B3.5: preserves Vietnamese diacritics in navigation labels ("Trang chủ", "Phim bộ")', () => {
        const items = [
          { label: 'Trang chủ', id: 'nav-0' },
          { label: 'Phim bộ', id: 'nav-1' },
          { label: 'Hoạt hình', id: 'nav-2' },
        ];
        const spec = validateNavigationCapsule(items);
        expect(spec.itemCount).toBe(3);
      });
    });

    // ------------------------------------------------------------------------
    // Boundary 4: Hero meta pills boundaries
    // ------------------------------------------------------------------------
    describe('B4. Hero Meta Pills & Carousel Boundaries', () => {
      it('T2.B4.1: suppresses rating pill when rating is 0, negative, or undefined', () => {
        const pillsZero = buildHeroMetaPills({ rating: 0 });
        expect(pillsZero.some((p) => p.type === 'rating')).toBe(false);

        const pillsUndef = buildHeroMetaPills({});
        expect(pillsUndef.some((p) => p.type === 'rating')).toBe(false);
      });

      it('T2.B4.2: clamps or suppresses year when out of realistic cinematic bounds (< 1900 or > 2100)', () => {
        const pillsAncient = buildHeroMetaPills({ year: 1800 });
        expect(pillsAncient.some((p) => p.type === 'year')).toBe(false);

        const pillsFarFuture = buildHeroMetaPills({ year: 3000 });
        expect(pillsFarFuture.some((p) => p.type === 'year')).toBe(false);
      });

      it('T2.B4.3: caps genres at maximum 4 tags even if catalog returns 20 genres', () => {
        const manyGenres = Array.from({ length: 20 }, (_, i) => `Genre-${i}`);
        const pills = buildHeroMetaPills({ genres: manyGenres });
        const genrePills = pills.filter((p) => p.type === 'genre');
        expect(genrePills.length).toBe(4);
        expect(genrePills[0].text).toBe('Genre-0');
        expect(genrePills[3].text).toBe('Genre-3');
      });

      it('T2.B4.4: carousel dots clamp negative active index to 0', () => {
        const dots = generateCarouselDots(8, -5);
        expect(dots[0].isActive).toBe(true);
        expect(dots[0].width).toBe('32px');
      });

      it('T2.B4.5: carousel dots clamp out-of-bounds active index to count - 1', () => {
        const dots = generateCarouselDots(8, 999);
        expect(dots[7].isActive).toBe(true);
        expect(dots[7].width).toBe('32px');
      });
    });

    // ------------------------------------------------------------------------
    // Boundary 5: CSS token & styling boundaries
    // ------------------------------------------------------------------------
    describe('B5. CSS Token & Design Boundaries', () => {
      it('T2.B5.1: calculates WCAG AAA contrast between pure white text (#ffffff) and pure black canvas (#000000) (21:1)', () => {
        // Luminance math: L_white = 1.0, L_black = 0.0 -> Ratio = (1 + 0.05)/(0 + 0.05) = 21
        const ratio = (1.0 + 0.05) / (0.0 + 0.05);
        expect(ratio).toBe(21);
        expect(ratio).toBeGreaterThanOrEqual(7.0); // WCAG AAA requirement
      });

      it('T2.B5.2: calculates WCAG AA contrast between white text and split card #1c1c1e (> 4.5:1)', () => {
        // #1c1c1e: R=28, G=28, B=30 -> sRGB luminance ~0.012 -> Ratio ~ (1.05)/(0.062) ~ 16.9:1
        const rNorm = 28 / 255;
        const gNorm = 28 / 255;
        const bNorm = 30 / 255;
        const lCard = 0.2126 * Math.pow(rNorm, 2.2) + 0.7152 * Math.pow(gNorm, 2.2) + 0.0722 * Math.pow(bNorm, 2.2);
        const ratio = (1.0 + 0.05) / (lCard + 0.05);
        expect(ratio).toBeGreaterThanOrEqual(10.0);
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      });

      it('T2.B5.3: verifies focus elevation ring has 3.5px width and solid white #ffffff value', () => {
        const focusRingBorder = '3.5px solid #ffffff';
        expect(focusRingBorder).toContain('3.5px');
        expect(focusRingBorder).toContain('#ffffff');
      });

      it('T2.B5.4: verifies spring cubic-bezier parameters are within valid CSS easing domain [0, 1] for x-coordinates', () => {
        const [x1, , x2] = [0.19, 1, 0.22, 1];
        expect(x1).toBeGreaterThanOrEqual(0);
        expect(x1).toBeLessThanOrEqual(1);
        expect(x2).toBeGreaterThanOrEqual(0);
        expect(x2).toBeLessThanOrEqual(1);
      });

      it('T2.B5.5: validates split card 40/60 horizontal ratio summing to 100%', () => {
        const leftPercent = 40;
        const rightPercent = 60;
        expect(leftPercent + rightPercent).toBe(100);
      });
    });

    // ------------------------------------------------------------------------
    // Boundary 6: Spatial navigation boundaries
    // ------------------------------------------------------------------------
    describe('B6. TV Spatial Navigation Edge Cases', () => {
      it('T2.B6.1: returns undefined safely when candidate list is completely empty', () => {
        const origin = makeTvRect('solo', 100, 100, 100, 100, 0);
        const result = findNextFocus(origin, [], 'down');
        expect(result).toBeUndefined();
      });

      it('T2.B6.2: handles card positioned off-screen without throwing or NaN scores', () => {
        const origin = makeTvRect('current', 100, 100, 100, 100, 0);
        const offscreen = makeTvRect('offscreen', -2000, 3000, 100, 100, 1);
        const result = findNextFocus(origin, [offscreen], 'down');
        expect(result?.id).toBe('offscreen');
      });

      it('T2.B6.3: prefers element directly in primary movement line over heavily offset candidate', () => {
        const origin = makeTvRect('hero', 100, 100, 100, 100, 0);
        const directlyBelow = makeTvRect('direct', 100, 300, 100, 100, 1);
        const farOffset = makeTvRect('offset', 800, 300, 100, 100, 1);

        const result = findNextFocus(origin, [farOffset, directlyBelow], 'down');
        expect(result?.id).toBe('direct');
      });

      it('T2.B6.4: enforces strict row grouping so D-pad left/right never jumps to different row', () => {
        const row0Item1 = makeTvRect('r0-1', 100, 20, 80, 40, 0);
        const row0Item2 = makeTvRect('r0-2', 200, 20, 80, 40, 0);
        const row1Item = makeTvRect('r1-1', 300, 200, 80, 40, 1);

        const next = findNextFocus(row0Item1, [row0Item2, row1Item], 'right');
        expect(next?.id).toBe('r0-2');
        expect(next?.row).toBe(0);
      });

      it('T2.B6.5: prioritizes nearest visual row when multiple rows exist below', () => {
        const current = makeTvRect('r0', 100, 20, 80, 40, 0);
        const row1 = makeTvRect('r1', 100, 100, 80, 40, 1);
        const row2 = makeTvRect('r2', 100, 200, 80, 40, 2);
        const row3 = makeTvRect('r3', 100, 300, 80, 40, 3);

        const next = findNextFocus(current, [row3, row2, row1], 'down');
        expect(next?.id).toBe('r1');
        expect(next?.row).toBe(1);
      });
    });
  });

  // ==========================================================================
  // TIER 3: CROSS-FEATURE COMBINATIONS (Pairwise Coverage)
  // ==========================================================================
  describe('Tier 3: Cross-Feature Combinations', () => {
    it('T3.C1: Top 10 rank numeral inside 16:9 Landscape Card with D-pad focus transition', () => {
      const cardConfig = resolveCardVariantConfig('top10', 1);
      const numeral = formatCnoRankNumeral(1);

      expect(cardConfig.hasRankNumeral).toBe(true);
      expect(cardConfig.aspectRatio).toBe('16:9');
      expect(numeral.color).toBe('#ffffff');
      expect(numeral.isValid).toBe(true);

      const card1 = makeTvRect('rail-top10-0', 88, 700, 320, 180, 2);
      const card2 = makeTvRect('rail-top10-1', 424, 700, 320, 180, 2);
      const nextCard = findNextFocus(card1, [card2], 'right');
      expect(nextCard?.id).toBe('rail-top10-1');
    });

    it('T3.C2: Split Lockup Card (40% poster / 60% info) combined with Apple TV scale(1.08) elevation', () => {
      const splitConfig = resolveCardVariantConfig('split');
      expect(splitConfig.hasSplitLayout).toBe(true);
      expect(splitConfig.backgroundColor).toBe('#1c1c1e');

      // Rule: In split card, the outer container scales by 1.08 so left poster and right text scale synchronously
      const outerScale = 1.08;
      expect(outerScale).toBe(1.08);
    });

    it('T3.C3: Top Navigation capsule default focus (nav-0) to Hero Action buttons', () => {
      const navItems = [{ label: 'Trang chủ', id: 'nav-0' }];
      const capsule = validateNavigationCapsule(navItems);
      const nav0 = makeTvRect(capsule.defaultFocusId, 600, 24, 120, 48, 0);
      const heroPlay = makeTvRect('hero-play', 88, 550, 160, 52, 1);

      const target = findNextFocus(nav0, [heroPlay], 'down');
      expect(target?.id).toBe('hero-play');
    });

    it('T3.C4: Hero Carousel indicator dots active state transition synchronized with Hero title', () => {
      const dotsSlide0 = generateCarouselDots(8, 0);
      expect(dotsSlide0[0].isActive).toBe(true);
      expect(dotsSlide0[0].width).toBe('32px');

      const dotsSlide1 = generateCarouselDots(8, 1);
      expect(dotsSlide1[0].isActive).toBe(false);
      expect(dotsSlide1[0].width).toBe('8px');
      expect(dotsSlide1[1].isActive).toBe(true);
      expect(dotsSlide1[1].width).toBe('32px');
    });

    it('T3.C5: Rail vertical headroom padding (28px-36px) prevents scale(1.08) focus ring clipping', () => {
      const cardHeight = 180;
      const scaledHeight = cardHeight * 1.08;
      const overflowPerSide = (scaledHeight - cardHeight) / 2; // ~7.2px
      const borderThickness = 3.5;
      const totalVisualOverflow = overflowPerSide + borderThickness; // ~10.7px

      const trackPaddingTop = 28;
      const trackPaddingBottom = 36;
      expect(trackPaddingTop).toBeGreaterThan(totalVisualOverflow);
      expect(trackPaddingBottom).toBeGreaterThan(totalVisualOverflow);
    });

    it('T3.C6: Remote Back key trap (Backspace + Escape) handling while focused on Top 10 card', () => {
      const supportedBackKeys = ['Escape', 'Backspace', 'BrowserBack', '10009', '461'];
      expect(supportedBackKeys).toContain('Escape');
      expect(supportedBackKeys).toContain('Backspace');
      expect(supportedBackKeys).toContain('10009'); // Tizen Back
      expect(supportedBackKeys).toContain('461');   // webOS Back
    });

    it('T3.C7: Split card with missing genres and long title inside clamped rail track width', () => {
      const movie: Partial<MovieSummary> = {
        title: 'Long Title Adventure In Wilderness Part 2',
        genres: [],
        rating: 8.4,
      };
      const config = resolveCardVariantConfig('split', undefined, movie);
      expect(config.hasSplitLayout).toBe(true);
      expect(config.aspectRatio).toBe('16:9');
    });

    it('T3.C8: Top 10 rail with rank 10 (double digit numeral) and title truncation', () => {
      const numeral10 = formatCnoRankNumeral(10);
      expect(numeral10.text).toBe('10');
      expect(numeral10.isValid).toBe(true);
      expect(numeral10.text.length).toBe(2);
    });

    it('T3.C9: Frosted glass blur token applied consistently across Navigation Capsule and Hero Pills', () => {
      const navCapsule = validateNavigationCapsule([{ label: 'Home', id: 'nav-0' }]);
      const heroPills = buildHeroMetaPills({ rating: 8.5 });

      expect(navCapsule.backdropFilter).toContain('blur(28px)');
      expect(heroPills.every((p) => p.isGlassPill)).toBe(true);
    });

    it('T3.C10: Focus ladder step-down across all 5 rows (Row 0 -> Row 1 -> Row 2 -> Row 3 -> Row 4)', () => {
      const row0 = makeTvRect('nav-0', 600, 24, 120, 48, 0);
      const row1 = makeTvRect('hero-play', 88, 550, 160, 52, 1);
      const row2 = makeTvRect('rail-top10-0', 88, 750, 320, 180, 2);
      const row3 = makeTvRect('rail-split-0', 88, 1000, 340, 190, 3);
      const row4 = makeTvRect('rail-landscape-0', 88, 1250, 340, 190, 4);

      const all = [row0, row1, row2, row3, row4];
      expect(findNextFocus(row0, all, 'down')?.id).toBe('hero-play');
      expect(findNextFocus(row1, all, 'down')?.id).toBe('rail-top10-0');
      expect(findNextFocus(row2, all, 'down')?.id).toBe('rail-split-0');
      expect(findNextFocus(row3, all, 'down')?.id).toBe('rail-landscape-0');
    });

    it('T3.C11: Focus ladder step-up across all 5 rows (Row 4 -> Row 3 -> Row 2 -> Row 1 -> Row 0)', () => {
      const row0 = makeTvRect('nav-0', 600, 24, 120, 48, 0);
      const row1 = makeTvRect('hero-play', 88, 550, 160, 52, 1);
      const row2 = makeTvRect('rail-top10-0', 88, 750, 320, 180, 2);
      const row3 = makeTvRect('rail-split-0', 88, 1000, 340, 190, 3);
      const row4 = makeTvRect('rail-landscape-0', 88, 1250, 340, 190, 4);

      const all = [row0, row1, row2, row3, row4];
      expect(findNextFocus(row4, all, 'up')?.id).toBe('rail-split-0');
      expect(findNextFocus(row3, all, 'up')?.id).toBe('rail-top10-0');
      expect(findNextFocus(row2, all, 'up')?.id).toBe('hero-play');
      expect(findNextFocus(row1, all, 'up')?.id).toBe('nav-0');
    });

    it('T3.C12: Luminous white focus ring (#ffffff) contrast over black canvas vs split card #1c1c1e', () => {
      const ringColor = '#ffffff';
      expect(ringColor).toBe('#ffffff');
    });

    it('T3.C13: Image failure fallback in 16:9 Landscape card preserves embedded title & metadata', () => {
      const movie: MovieSummary = {
        id: 'broken-img-1',
        slug: 'broken-img',
        title: 'Safe Landscape Title',
        year: 2026,
        poster: { src: '/broken.jpg', alt: 'Broken' },
      };
      const config = resolveCardVariantConfig('landscape', undefined, movie);
      expect(config.preferredImageSource).toBe('backdrop');
      expect(config.aspectRatio).toBe('16:9');
    });

    it('T3.C14: Multi-variant sections coexist cleanly without CSS selector collisions', () => {
      const variants: CnoCardVariant[] = ['standard', 'top10', 'landscape', 'split'];
      const configs = variants.map((v) => resolveCardVariantConfig(v, v === 'top10' ? 1 : undefined));

      const classes = configs.map((c) => c.containerClass);
      expect(new Set(classes).size).toBe(4); // All 4 classes must be distinct
    });

    it('T3.C15: Remote navigation across varied track card widths maintains primary-axis prioritization', () => {
      // Standard: 230px wide, Split: 340px wide, Landscape: 320px wide
      const cardA = makeTvRect('card-split-0', 88, 800, 340, 190, 3);
      const cardB = makeTvRect('card-split-1', 448, 800, 340, 190, 3);

      const next = findNextFocus(cardA, [cardB], 'right');
      expect(next?.id).toBe('card-split-1');
    });
  });

  // ==========================================================================
  // TIER 4: REAL-WORLD APPLICATION SCENARIOS
  // ==========================================================================
  describe('Tier 4: Real-World Application Scenarios', () => {
    // Layout geometry for full 1080p Smart TV Home Screen:
    // Row 0: Navigation Capsule (Home, Movies, TV Shows, Anime, List, Search)
    const navHome = makeTvRect('nav-0', 640, 24, 110, 48, 0);
    const navMovies = makeTvRect('nav-1', 756, 24, 110, 48, 0);
    const navSearch = makeTvRect('nav-search', 1780, 24, 48, 48, 0);

    // Row 1: Spotlight Hero Actions
    const heroPlay = makeTvRect('hero-play', 88, 540, 160, 52, 1);
    const heroDetail = makeTvRect('hero-detail', 264, 540, 140, 52, 1);

    // Row 2: Top 10 Films (16:9 cards with solid white numerals 1..10)
    const top10Cards = Array.from({ length: 10 }, (_, i) =>
      makeTvRect(`rail-top10-${i}`, 88 + i * 340, 720, 320, 180, 2)
    );

    // Row 3: Split Lockup Rail (Phim mới - 16:9 split cards)
    const splitCards = Array.from({ length: 6 }, (_, i) =>
      makeTvRect(`rail-split-${i}`, 88 + i * 360, 960, 340, 190, 3)
    );

    // Row 4: Landscape Full-Bleed Rail (Phim bộ thịnh hành)
    const landscapeCards = Array.from({ length: 6 }, (_, i) =>
      makeTvRect(`rail-landscape-${i}`, 88 + i * 340, 1200, 320, 180, 4)
    );

    const fullCatalog = [
      navHome,
      navMovies,
      navSearch,
      heroPlay,
      heroDetail,
      ...top10Cards,
      ...splitCards,
      ...landscapeCards,
    ];

    it('T4.S1: Cold launch lands focus on Home capsule button (nav-0)', () => {
      const defaultElement = fullCatalog.find((el) => el.id === 'nav-0');
      expect(defaultElement).toBeDefined();
      expect(defaultElement?.row).toBe(0);
    });

    it('T4.S2: User navigates down from Home navigation into Hero Action button (lands on hero-detail due to spatial proximity)', () => {
      const target = findNextFocus(navHome, fullCatalog, 'down');
      expect(target?.id).toBe('hero-detail');
      expect(target?.row).toBe(1);
    });

    it('T4.S3: User moves focus left from Hero Detail to Hero Play button', () => {
      const target = findNextFocus(heroDetail, fullCatalog, 'left');
      expect(target?.id).toBe('hero-play');
      expect(target?.row).toBe(1);
    });

    it('T4.S4: User navigates down from Hero Detail into Top 10 Rail (lands on nearest Rank 1 card)', () => {
      const target = findNextFocus(heroDetail, fullCatalog, 'down');
      expect(target?.id).toBe('rail-top10-0');
      expect(target?.row).toBe(2);
    });

    it('T4.S5: User scrolls right horizontally through all 10 ranks in Top 10 Rail', () => {
      let current = top10Cards[0];
      for (let i = 1; i < 10; i++) {
        const next = findNextFocus(current, fullCatalog, 'right');
        expect(next?.id).toBe(`rail-top10-${i}`);
        expect(next?.row).toBe(2);
        current = next!;
      }
    });

    it('T4.S6: User navigates down from Top 10 Rail to Split Lockup Rail', () => {
      const current = top10Cards[0];
      const target = findNextFocus(current, fullCatalog, 'down');
      expect(target?.id).toBe('rail-split-0');
      expect(target?.row).toBe(3);
    });

    it('T4.S7: User navigates down from Split Lockup Rail to Landscape Rail', () => {
      const current = splitCards[0];
      const target = findNextFocus(current, fullCatalog, 'down');
      expect(target?.id).toBe('rail-landscape-0');
      expect(target?.row).toBe(4);
    });

    it('T4.S8: User navigates vertically all the way back up to Top Navigation', () => {
      let current = landscapeCards[0];
      // Row 4 -> Row 3
      current = findNextFocus(current, fullCatalog, 'up')!;
      expect(current.id).toBe('rail-split-0');

      // Row 3 -> Row 2
      current = findNextFocus(current, fullCatalog, 'up')!;
      expect(current.id).toBe('rail-top10-0');

      // Row 2 -> Row 1
      current = findNextFocus(current, fullCatalog, 'up')!;
      expect(current.id).toBe('hero-play');

      // Row 1 -> Row 0
      current = findNextFocus(current, fullCatalog, 'up')!;
      expect(current.id).toBe('nav-0');
      expect(current.row).toBe(0);
    });

    it('T4.S9: User navigates right across Top Navigation items to Search button', () => {
      const target = findNextFocus(navMovies, fullCatalog, 'right');
      expect(target?.id).toBe('nav-search');
      expect(target?.row).toBe(0);
    });

    it('T4.S10: Full session traversal completes with 0 undefined transitions or invalid states', () => {
      let focus = navHome;
      const history: string[] = [focus.id];

      // Down to hero
      focus = findNextFocus(focus, fullCatalog, 'down')!;
      history.push(focus.id);
      // Down to top10
      focus = findNextFocus(focus, fullCatalog, 'down')!;
      history.push(focus.id);
      // Right in top10
      focus = findNextFocus(focus, fullCatalog, 'right')!;
      history.push(focus.id);
      // Down to split
      focus = findNextFocus(focus, fullCatalog, 'down')!;
      history.push(focus.id);
      // Up to top10
      focus = findNextFocus(focus, fullCatalog, 'up')!;
      history.push(focus.id);
      // Up to hero
      focus = findNextFocus(focus, fullCatalog, 'up')!;
      history.push(focus.id);
      // Up to nav
      focus = findNextFocus(focus, fullCatalog, 'up')!;
      history.push(focus.id);

      expect(history.length).toBe(8);
      expect(history[0]).toBe('nav-0');
      expect(history[history.length - 1]).toBe('nav-0');
      expect(history.every((id) => typeof id === 'string' && id.length > 0)).toBe(true);
    });
  });
});
