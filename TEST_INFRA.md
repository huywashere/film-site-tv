# FlexPhim TV — E2E Testing Infrastructure (Cno.to Redesign)

## Overview & Architecture

This document establishes the test infrastructure, specification matrices, and 4-tier opaque-box test architecture for the **FlexPhim TV Cno.to (Sky) Redesign**.
The test suite validates remote-first 10-foot TV interactions, typography, layout models, frosted glass tokens, and spatial navigation against authoritative specifications derived from:
- `cno_tv_redesign_plan.md`
- `cno_showcase.html`
- `cno-beta-analysis.json` (Real scraped DOM and computed styles from `https://beta.cno.to/`)
- `PROJECT.md` & `ORIGINAL_REQUEST.md`

---

## 4-Tier Test Suite Structure

```
TEST INFRASTRUCTURE (86 Tests in tests/unit/cno-redesign-parity.test.ts)
├── Tier 1: Feature Coverage (31 tests) [>=5 per feature]
│   ├── F1. Card Variants Discrimination (6 tests)
│   ├── F2. Top 10 Solid White Rank Numerals (5 tests)
│   ├── F3. Floating Navigation Capsule 15px (5 tests)
│   ├── F4. Hero Meta Pills & Carousel Dots (5 tests)
│   ├── F5. CSS Token & Style Integrity (5 tests)
│   └── F6. TV Spatial Navigation Ladders (5 tests)
├── Tier 2: Boundary & Corner Cases (30 tests) [>=5 per feature]
│   ├── B1. Hostile/Missing Card Inputs (5 tests)
│   ├── B2. Rank Numeral Boundary Out-of-Bounds (5 tests)
│   ├── B3. Navigation Capsule Extreme Conditions (5 tests)
│   ├── B4. Hero Metadata Clamping & Empty State (5 tests)
│   ├── B5. Design Token Math & Contrast Ratios (5 tests)
│   └── B6. Spatial Navigation Coordinate Edge Cases (5 tests)
├── Tier 3: Cross-Feature Combinations (15 tests) [Pairwise]
│   ├── C1..C15 Pairwise Interactions & State Cascades
└── Tier 4: Real-World Application Scenarios (10 tests) [End-to-End TV Journeys]
    └── S1..S10 Cold Start, Traversal, Modal Trap, and Focus Recovery
```

---

## Tier 1: Feature Coverage (31 Tests)

| ID | Feature | Authoritative Source | Description & Assertion |
|---|---|---|---|
| T1.1 | F1. Standard Card | `PROJECT.md` § F4, F5 | 2:3 aspect ratio, poster image priority, standard `.movie-card` class |
| T1.2 | F1. Landscape Card | `cno_showcase.html` § Card 1 | 16:9 aspect ratio, backdrop image priority, bottom vignette overlay |
| T1.3 | F1. Split Lockup Card | `cno_tv_redesign_plan.md` § C2 | 16:9 split card on `#1c1c1e` background, 40/60 poster/info split |
| T1.4 | F1. Top 10 Card | `cno_showcase.html` § Card C | 16:9 card with rank numeral enabled for valid ranks 1..10 |
| T1.5 | F1. Variant Defaulting | Interface Contract | Defaults undefined or empty string variant to standard 2:3 card |
| T1.6 | F1. Continue Watching | Interface Contract | Maps `continue` variant to 16:9 landscape with continue modifier |
| T2.1 | F2. Rank Formatting | `PROJECT.md` § F6 | Validates exact string output `'1'` through `'10'` |
| T2.2 | F2. Solid White Color | `cno_showcase.html` § Card C | Mandates `#ffffff` solid fill (no hollow or gradient stroke) |
| T2.3 | F2. Font Weight | `cno_tv_redesign_plan.md` § C2 | Enforces ultra-bold font weight 900 for 10-foot legibility |
| T2.4 | F2. Ambient Drop Shadow | `cno_showcase.html` | Enforces `0 4px 12px rgba(0, 0, 0, 0.9)` for artwork contrast |
| T2.5 | F2. Corner Position | `cno_tv_redesign_plan.md` | Strict bottom-left corner positioning |
| T3.1 | F3. Capsule Radius | `cno-beta-analysis.json` § navHTML | Exact `15px` border radius (Cno.to 15px pill standard) |
| T3.2 | F3. Glass Filter | `cno_showcase.html` § Nav | `backdrop-filter: blur(28px) saturate(180%)` |
| T3.3 | F3. Micro Border | `cno_showcase.html` § Nav | `1px solid rgba(255, 255, 255, 0.12)` micro-border |
| T3.4 | F3. Default Focus | `use-remote-navigation.ts` | Marks first button ("Trang chủ" / `nav-0`) with `data-tv-focus-default="true"` |
| T3.5 | F3. Focus Row | TV Layout Contract | Assigns `data-focus-row="0"` to entire top capsule |
| T4.1 | F4. Rating Pill | `cno-beta-analysis.json` § pills | Formats rating with star emoji (`⭐ 8.6/10`) |
| T4.2 | F4. Year Pill | `cno-beta-analysis.json` § pills | Formats release year with calendar emoji (`📅 2026`) |
| T4.3 | F4. Duration Pill | `cno-beta-analysis.json` § pills | Formats runtime with stopwatch emoji (`⏱ 1 hr 45 min`) |
| T4.4 | F4. Carousel Dots | `cno-beta-analysis.json` § hero | Generates exactly 8 indicator dots matching 8 hero slides |
| T4.5 | F4. Active Pill Elongation | `cno_showcase.html` § Hero | Active dot is elongated 32px white pill; inactive dots are 8px circles |
| T5.1 | F5. Canvas Token | `tokens.css` / Cno.to | Pure cinema black `--color-canvas: #000000` |
| T5.2 | F5. Card Token | `tokens.css` / Cno.to | Apple TV dark grey `--color-cno-card: #1c1c1e` |
| T5.3 | F5. Radius Tokens | `tokens.css` / Cno.to | `--radius-cno-pill: 15px` and `--radius-cno-card: 14px` |
| T5.4 | F5. Spring Physics | `tokens.css` / AGENTS.md | `cubic-bezier(0.19, 1, 0.22, 1)` |
| T5.5 | F5. Aspect Ratio Math | Geometry Standard | Verifies 16:9 ratio precision ($1920/1080 = 1.7778$) |
| T6.1 | F6. Row 0 to Row 1 | Spatial Nav Engine | Down from Top Nav capsule lands on nearest Hero action button (`hero-detail`) |
| T6.2 | F6. Row 1 to Row 2 | Spatial Nav Engine | Down from Hero Play lands on Row 2 First Rail card (`rail-0-0`) |
| T6.3 | F6. Horizontal Row 1 | Spatial Nav Engine | Left/Right navigation between Hero Play and Detail buttons |
| T6.4 | F6. Row 2 to Row 1 | Spatial Nav Engine | Up from Rail Card 0 lands on nearest Row 1 Hero Play button |
| T6.5 | F6. Row 1 to Row 0 | Spatial Nav Engine | Up from Hero button lands on Top Navigation capsule |

---

## Tier 2: Boundary & Corner Cases (30 Tests)

| ID | Boundary Category | Input Condition | Expected Behavior |
|---|---|---|---|
| T2.B1.1 | Card Inputs | Missing poster & backdrop URLs | Renders clean fallback state without runtime exception |
| T2.B1.2 | Card Inputs | 500-character movie title | Preserves card configuration and delegates ellipsis |
| T2.B1.3 | Card Inputs | XSS/Hostile `<script>` variant string | Falls back safely to standard 2:3 card configuration |
| T2.B1.4 | Card Inputs | Mixed case variants (`SPLIT`, `Top10`) | Case-insensitively normalizes to canonical variant |
| T2.B1.5 | Card Inputs | Undefined or empty genres array | Prevents NaN or undefined badge rendering |
| T2.B2.1 | Rank Numerals | Rank 0 | Marks invalid; suppresses rank display |
| T2.B2.2 | Rank Numerals | Rank 11..100 | Marks invalid (strictly ranks 1..10 allowed) |
| T2.B2.3 | Rank Numerals | Negative rank (-1, -10) | Suppresses rank display safely |
| T2.B2.4 | Rank Numerals | Non-integer (1.5, NaN, Infinity) | Rejects non-integers without crashing |
| T2.B2.5 | Rank Numerals | Strings/Objects (`"1"`, `{ rank: 1 }`) | Rejects non-number primitives |
| T2.B3.1 | Nav Capsule | Empty navigation array | Defaults safely to item count 0 and `nav-0` fallback |
| T2.B3.2 | Nav Capsule | Single navigation item | Handles single item without boundary exception |
| T2.B3.3 | Nav Capsule | Right arrow at rightmost tab | Clamps focus; returns undefined without wrapping |
| T2.B3.4 | Nav Capsule | Left arrow at leftmost tab | Clamps focus; returns undefined without wrapping |
| T2.B3.5 | Nav Capsule | Vietnamese diacritics in labels | String integrity preserved for screen reader labels |
| T2.B4.1 | Hero Meta | Rating 0 or negative | Suppresses rating pill cleanly |
| T2.B4.2 | Hero Meta | Year < 1900 or > 2100 | Suppresses unrealistic release year pills |
| T2.B4.3 | Hero Meta | 20 genres in catalog feed | Clamps to first 4 genres to prevent UI overflow |
| T2.B4.4 | Hero Meta | Negative active carousel index | Clamps active index to 0 |
| T2.B4.5 | Hero Meta | Carousel index > count | Clamps active index to `count - 1` |
| T2.B5.1 | CSS Tokens | Contrast on pure black canvas | WCAG AAA compliant (21:1 ratio between #fff and #000) |
| T2.B5.2 | CSS Tokens | Contrast on #1c1c1e split card | WCAG AA compliant (> 10:1 ratio, exceeds 4.5:1 threshold) |
| T2.B5.3 | CSS Tokens | Focus ring thickness | 3.5px solid #ffffff Apple TV elevation standard |
| T2.B5.4 | CSS Tokens | Spring bezier coordinates | All x-coordinates lie within valid CSS easing interval [0, 1] |
| T2.B5.5 | CSS Tokens | Split card proportion | Left (40%) + Right (60%) sums to exactly 100% |
| T2.B6.1 | Spatial Nav | Empty candidate array | Returns `undefined` without throwing |
| T2.B6.2 | Spatial Nav | Offscreen coordinates | Scored properly without NaN or negative penalties |
| T2.B6.3 | Spatial Nav | Primary axis vs diagonal | Prefers collinear item over distant offset item |
| T2.B6.4 | Spatial Nav | Strict row grouping | Left/Right key never jumps to another row |
| T2.B6.5 | Spatial Nav | Multi-row descent | Selects nearest visual row below (Row $N+1$) |

---

## Tier 3: Cross-Feature Combinations (15 Tests)

| ID | Combination Pair | Verification Detail |
|---|---|---|
| T3.C1 | Top 10 + 16:9 Landscape Card + D-pad | Validates numeral #ffffff rendering and horizontal navigation across cards |
| T3.C2 | Split Card + scale(1.08) Elevation | Ensures outer container scales as a unit without seam displacement |
| T3.C3 | Nav Capsule + Hero Action Button | Validates vertical drop from `nav-0` to Row 1 button |
| T3.C4 | Carousel Dots + Hero Slide Sync | Synchronizes active 32px pill highlight with slide transitions |
| T3.C5 | Rail Headroom + scale(1.08) Ring | Verifies 28px/36px padding accommodates 10.7px total focus ring overflow |
| T3.C6 | Remote Back Key + Top 10 Focus | Verifies `Escape` and `Backspace` both trigger overlay trap handlers |
| T3.C7 | Split Card + Track Width Clamping | Renders within `clamp(280px, 22vw, 380px)` without horizontal squishing |
| T3.C8 | Rank 10 + Title Truncation | Double-digit rank numeral (2 glyphs) renders cleanly alongside title |
| T3.C9 | Frosted Glass across Nav + Hero | Verifies uniform `blur(28px) saturate(180%)` tokens across all components |
| T3.C10 | 5-Row Ladder Step-Down | Row 0 (Nav) $\to$ Row 1 (Hero) $\to$ Row 2 (Top 10) $\to$ Row 3 (Split) $\to$ Row 4 (Landscape) |
| T3.C11 | 5-Row Ladder Step-Up | Row 4 $\to$ Row 3 $\to$ Row 2 $\to$ Row 1 $\to$ Row 0 |
| T3.C12 | Luminous Ring Contrast Check | Focus ring maintains high visibility against both #000000 and #1c1c1e |
| T3.C13 | Image Failure + Landscape Artwork | Image error displays fallback icon while keeping embedded metadata intact |
| T3.C14 | Multi-Variant Coexistence | Standard, top10, landscape, and split cards render on same page without class clashes |
| T3.C15 | Multi-Width Track Alignment | Spatial navigation balances different card widths (230px, 320px, 340px) |

---

## Tier 4: Real-World Application Scenarios (10 Tests)

1. **T4.S1: Cold Launch Default Focus**: Focus immediately lands on "Trang chủ" (`nav-0`) in Topbar capsule with visible active indicator.
2. **T4.S2: Navigation to Hero**: Down arrow from `nav-0` lands smoothly on nearest Hero action button (`hero-detail`).
3. **T4.S3: Hero Horizontal Toggle**: Left arrow transitions focus between "Chi tiết" and "Xem ngay" (`hero-play`).
4. **T4.S4: Descent to Top 10 Rail**: Down arrow from Hero lands on Rank 1 card (`rail-top10-0`).
5. **T4.S5: Complete Top 10 Rail Traversal**: Right arrow navigates through Rank 1, 2, ..., 10 with zero dropped steps.
6. **T4.S6: Descent to Split Lockup Rail**: Down arrow enters Row 3 (Split Lockup rail) at aligned card.
7. **T4.S7: Descent to Landscape Rail**: Down arrow enters Row 4 (16:9 Landscape rail).
8. **T4.S8: Full Ascent Traversal**: Up arrow steps from Row 4 $\to$ Row 3 $\to$ Row 2 $\to$ Row 1 $\to$ Row 0.
9. **T4.S9: Utility Navigation**: Right arrow traverses capsule tabs to "Tìm kiếm" (`nav-search`).
10. **T4.S10: Full Session Cycle**: 8-transition roundtrip traversal completes with 0 undefined states or focus losses.

---

## How to Run Tests

### Unit & Parity Suite (Fast Opaque-Box Execution)
```bash
pnpm test
```
*Current Suite: 10 test files, 202 passed, duration ~7s.*

### Playwright 1080p Visual Parity Inspection
```bash
pnpm test:e2e tests/e2e/capture-redesign-parity.spec.ts --project tv-1080p
```

### TypeScript Validation
```bash
pnpm typecheck
```

---

## Verification & Status Summary

| Tier | Category | Count | Status |
|---|---|---|---|
| Tier 1 | Feature Coverage | 31 | ✅ PASSING |
| Tier 2 | Boundary & Corner Cases | 30 | ✅ PASSING |
| Tier 3 | Cross-Feature Combinations | 15 | ✅ PASSING |
| Tier 4 | Real-World Application Scenarios | 10 | ✅ PASSING |
| **Total** | **Cno.to Redesign Parity Suite** | **86** | **✅ 100% PASSING** |
