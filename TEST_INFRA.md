# Test Infrastructure Specification — FlexPhim TV

## 1. Test Philosophy

### 1.1 Opaque-Box Requirement-Driven Testing
Every test verifies observable behavior and DOM state without relying on internal component implementation details:
- **DOM & Focus State**: Tests inspect standard HTML accessibility roles (`role="dialog"`, `role="region"`, `role="button"`), visible text content, and TV spatial navigation attributes (`data-tv-focusable="true"`, `data-focus-id`, `data-focus-row`).
- **D-Pad Keyboard Control**: All interactions simulate genuine TV remote signals (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Enter`, `Select`, `Escape`, `Backspace`). Mouse-specific gestures or synthetic state mutations that bypass remote key handling are strictly forbidden.
- **Deterministic API Sandboxing**: Endpoints (`/api/v1/**`, `https://phimapi.com/**`, `https://phim.nguonc.com/**`, `https://api.tmdb.org/**`) are deterministically routed via Playwright fixtures to ensure test repeatability, speed, and offline capability without external network flakiness.

### 1.2 Remote 10-Foot UI Standards
Tests enforce TV-specific design invariants:
- **No Focus Traps**: Focus never gets trapped or lost during navigation between rows, dialogs, drawers, or player overlays.
- **Focus Restoration**: Closing an overlay (via `Escape` or `Back`) must restore focus to the originating trigger element.
- **TV Safe Margins**: All UI elements strictly stay within 1080p and 720p title-safe zones (5% overscan boundary) without horizontal overflow (`scrollWidth - clientWidth <= 1`).

---

## 2. Feature Inventory Mapping

| Feature # | Feature Name | Requirement Tracing | Scope & Description | Test Suite Target |
|-----------|--------------|---------------------|---------------------|-------------------|
| 1 | More Like This Rail | ORIGINAL_REQUEST §R1 | Horizontal rail of related / genre-recommended movies in MovieDetail with D-pad navigation | `tests/unit/web-parity.test.ts`, `tests/e2e/tv-web-parity.spec.ts` |
| 2 | Cast & Crew Info | ORIGINAL_REQUEST §R2 | Avatars / chips for actors and directors in MovieDetail with character info | `tests/unit/web-parity.test.ts`, `tests/e2e/tv-web-parity.spec.ts` |
| 3 | Person Search Navigation | ORIGINAL_REQUEST §R2 | Selecting a cast member navigates to CatalogPanel search pre-filled with their name | `tests/unit/web-parity.test.ts`, `tests/e2e/tv-web-parity.spec.ts` |
| 4 | Release Year Filter | ORIGINAL_REQUEST §R3 | CatalogPanel filter chips for 2020-2026 and 'Trước 2020' with instant filtering | `tests/unit/web-parity.test.ts`, `tests/e2e/tv-web-parity.spec.ts` |
| 5 | Catalog Sorting Options | ORIGINAL_REQUEST §R3 | CatalogPanel sort chips for 'Mới nhất', 'Xem nhiều', 'Đánh giá cao' | `tests/unit/web-parity.test.ts`, `tests/e2e/tv-web-parity.spec.ts` |
| 6 | Audio Track Switching | ORIGINAL_REQUEST §R4 | TvPlayer multi-channel audio track detection and switching interface in OSD | `tests/unit/web-parity.test.ts`, `tests/e2e/tv-web-parity.spec.ts` |
| 7 | Single Audio Track Fallback | ORIGINAL_REQUEST §R4 | When stream has 1 audio track, display active track with 'Không có audio phụ' | `tests/unit/web-parity.test.ts`, `tests/e2e/tv-web-parity.spec.ts` |
| 8 | 10-Foot UI Standards | ORIGINAL_REQUEST §R5 | Apple TV frosted glass, safe margins, focus visibility, Back/Escape restoration | `tests/unit/web-parity.test.ts`, `tests/e2e/tv-web-parity.spec.ts` |
| 9 | Programmatic & E2E Verification | ORIGINAL_REQUEST §R5 | Automated test suites passing 100% with exit code 0 | Vitest & Playwright runner |

---

## 3. Test Coverage Tiers

### Tier 1: Feature Coverage (>=5 test cases per feature for R1, R2, R3, R4, R5)

#### R1: More Like This / Related Movies Rail (5 tests)
- `TC-R1-U01`: `TvDetail` contract supports `relatedMovies` array with valid `MovieSummary` items.
- `TC-R1-U02`: Handles empty or undefined `relatedMovies` gracefully without breaking layout.
- `TC-R1-U03`: Ensures related movie recommendations filter out current movie itself.
- `TC-R1-U04`: Preserves poster image asset alt text and metadata in related movies.
- `TC-R1-U05`: Caps related movies list to 16 items for TV 1GB RAM budget.
- `TC-R1-E01`: Renders More Like This rail in MovieDetail with `data-tv-focusable="true"`.
- `TC-R1-E02`: D-pad navigation down reaches More Like This rail and selecting opens detail.

#### R2: Cast & Crew Information & Person Search (5 tests)
- `TC-R2-U01`: `PersonCredit` role discriminated union validates actors and directors.
- `TC-R2-U02`: Formats search query correctly when selecting an actor or director.
- `TC-R2-U03`: Handles Vietnamese diacritics and special characters in person names.
- `TC-R2-U04`: Separates directors and actors cleanly in MovieDetail view model.
- `TC-R2-U05`: Produces initial letter avatar placeholder when `avatarUrl` is missing.
- `TC-R2-E01`: Renders Cast & Crew avatars in MovieDetail and navigates to Search on select.

#### R3: CatalogPanel Year Filters & Sorting Options (5 tests)
- `TC-R3-U01`: Filters catalog by specific release year (e.g., 2024).
- `TC-R3-U02`: Filters catalog by 'Trước 2020' range (< 2020).
- `TC-R3-U03`: Returns all movies when filter is 'Tất cả'.
- `TC-R3-U04`: Sorts catalog by 'Mới nhất' (year descending).
- `TC-R3-U05`: Sorts catalog by 'Đánh giá cao' (matchScore descending).
- `TC-R3-E01`: Navigates CatalogPanel filter rows and maintains D-pad focus flow.

#### R4: Audio Track Switcher & Single Fallback (5 tests)
- `TC-R4-U01`: Normalizes Vietnamese audio track renditions with `VIET` badge.
- `TC-R4-U02`: Normalizes Original audio track renditions with `ORIGINAL` badge.
- `TC-R4-U03`: Handles single audio track stream fallback with 'Không có audio phụ' status.
- `TC-R4-U04`: Handles empty or nameless audio tracks gracefully.
- `TC-R4-U05`: Formats multi-channel audio descriptors (5.1 Vòm vs Stereo 2.0).
- `TC-R4-E01`: Opens Audio & Subtitles dialog in TvPlayer and switches audio tracks.

#### R5: 10-Foot UI Safe Zones & Remote Navigation (5 tests)
- `TC-R5-U01`: Verifies 1080p TV safe zones (5% margin / 96px total horizontal inset).
- `TC-R5-U02`: Verifies 720p TV safe zones (5% margin / 64px total horizontal inset).
- `TC-R5-U03`: Ensures focus row indexes strictly increment sequentially in MovieDetail layout.
- `TC-R5-U04`: Validates D-pad key mappings conform to standard TV remote keys without Tab.
- `TC-R5-U05`: Validates aspect ratio calculations maintain 16:9 widescreen ratio.
- `TC-R5-E01`: Preserves safe margins across 1080p and 720p viewports without layout overflow.

---

### Tier 2: Boundary & Corner Cases
- **Empty Cast**: When movie detail has 0 actors and 0 directors, Cast & Crew section gracefully hides without breaking focus row traversal.
- **Empty Related Movies**: Standalone films with no recommendations hide More Like This rail gracefully.
- **Single Audio Track Stream**: When stream contains only 1 track, OSD switcher displays single active track badge and 'Không có audio phụ' fallback.
- **Empty Search Results**: Special characters or non-existent movie names render TV-friendly empty state with search advice.
- **Extreme Release Years**: Old classical films (< 1980) properly grouped under 'Trước 2020'.

---

### Tier 3: Cross-Feature Combinations
- **Detail -> Related -> New Detail**: Opening More Like This item unmounts previous detail and opens new detail without trapped focus or memory leak.
- **Detail -> Cast Member -> Catalog Search -> Year Filter**: Selecting actor opens search pre-filled with name; applying year filter refines search results.
- **TvPlayer -> Audio Dialog -> Subtitle Dialog -> Return**: Opening audio settings modal inside video player, toggling audio and subtitles, then closing modal returns focus to OSD controls without pausing stream unintentionally.

---

### Tier 4: Real-World Workload Scenarios
- **Full TV Remote Living Room Journey**:
  1. TV boots to Home page with local artwork and top navigation.
  2. User navigates D-pad down to Hero "Chi tiết" and selects Enter.
  3. Detail dialog mounts with hero showcase, servers, cast avatars, and related rail.
  4. User navigates down to Cast & Crew and selects lead actor.
  5. Search panel opens pre-filled with actor's name.
  6. User presses Escape to return to MovieDetail (focus restored to cast chip).
  7. User navigates down to More Like This rail and selects recommended film.
  8. New film detail loads; user clicks "Xem ngay" to launch TvPlayer.
  9. Player starts video stream; user opens Audio & Subtitles dialog via D-pad.
  10. User selects audio rendition, closes dialog with Escape, and exits Player back to Home.

---

## 4. Test Execution & Infrastructure

### 4.1 Test Runners
- **Programmatic & Unit Suite**: `pnpm test` (`vitest run`)
- **End-to-End TV Suite**: `pnpm test:e2e` (`playwright test`)
- **Full Verification Gate**: `pnpm check:release` (`pnpm check && pnpm test:e2e`)

### 4.2 Target Profiles & Environments
- **tv-1080p Profile**: Desktop Chrome viewport 1920x1080 (Smart TV standard).
- **tv-720p Profile**: Desktop Chrome viewport 1280x720 (Entry-level Smart TV).
- **Node & Setup**: Vitest with `tests/setup.ts` mock environment.
