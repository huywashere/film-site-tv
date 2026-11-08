# Project: FlexPhim TV Web Parity for Production

## Architecture
- **Monorepo Structure (pnpm workspaces)**:
  - `packages/contracts`: Core TypeScript type definitions shared across packages (`MovieSummary`, `HeroFeature`, `TvDetail`, `TvServer`, `PersonCredit`).
  - `packages/api-client`: NetPhim API client (`getCatalog`, `getDetail`, `getPlayback`).
  - `packages/focus-navigation`: 2D spatial navigation engine for TV remote D-pads (`findNextFocus`, `focusRoot`, focus rows and candidate scoring).
  - `apps/tv-ui`: React + Vite TV application targeting 1080p Smart TVs (Android TV, Tizen, webOS), implementing 10-foot UI remote-first design.
  - `tests/e2e`: Playwright test suite for TV remote navigation and UI verification.

- **Data Flow**:
  - `direct-movie-provider` / `tvClient` fetches movie catalog, details, server streams, and genre-based related movies.
  - `App.tsx` manages root routing and overlay states (`detail`, `panel`, `playbackItem`), applying `inert` to background layers for accessible remote focus traps.
  - `MovieDetail` renders hero showcase, action buttons, server tabs, episode rails, Cast & Crew avatars, and "More Like This" recommendations.
  - `CatalogPanel` displays multi-row filters (Genre, Country, Release Year, Sort order), instant search, and 6-column movie grid.
  - `TvPlayer` wraps Hls.js with native fallback, offering OSD HUD, Next Episode PIP, Episode Drawer, Settings modal, and Multi-channel Audio Track Switcher dialog.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | More Like This (R1) | Display horizontal rail of related / genre-recommended movies in MovieDetail with D-pad navigation | M1 | ORIGINAL_REQUEST §R1 |
| 2 | Cast & Crew Info (R2) | Display Actors and Directors as focusable chips/avatars in MovieDetail with TMDB profile photo or initials | M1 | ORIGINAL_REQUEST §R2 |
| 3 | Person Search Navigation (R2) | Selecting an actor or director opens Catalog search pre-filled with that person's name | M1 | ORIGINAL_REQUEST §R2 |
| 4 | Release Year Filter (R3) | CatalogPanel filter chips for 2020-2026 and 'Trước 2020' with instant client-side filtering | M2 | ORIGINAL_REQUEST §R3 |
| 5 | Catalog Sorting Options (R3) | CatalogPanel sort chips for 'Mới nhất', 'Xem nhiều', and 'Đánh giá cao' with remote D-pad navigation | M2 | ORIGINAL_REQUEST §R3 |
| 6 | Audio Track Detection & Switching (R4) | Auto-detect HLS audio tracks, provide switcher in OSD, and switch active audio rendition | M3 | ORIGINAL_REQUEST §R4 |
| 7 | Single Audio Track Fallback (R4) | When stream has 1 or muxed audio track, display active track with 'Không có audio phụ' status | M3 | ORIGINAL_REQUEST §R4 |
| 8 | 10-foot UI Remote Standard (R5) | Apple TV+ frosted glass styling, clear focus states, safe margins (1080p), no focus trapping, Back/Escape restoration | M4 | ORIGINAL_REQUEST §R5 |
| 9 | E2E & Programmatic Verification (R5) | Automated test suite verifying D-pad navigation, catalog filters, audio switching with exit code 0 | M4 | ORIGINAL_REQUEST §R5 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | MovieDetail Web Parity | PersonCredit contracts, Cast & Crew avatars rail, Related Movies rail, person selection search navigation | none | DONE (worker_m1, 55 tests passed) |
| M2 | CatalogPanel Filter & Sort | Release Year filter (2020-2026), Sort options (Mới nhất, Xem nhiều, Đánh giá cao), D-pad row navigation | M1 | DONE (worker_m2, 70 tests passed) |
| M3 | TvPlayer Audio Track Switcher | Hls.js audio tracks listener, label normalization, single-track fallback, frosted glass OSD dialog | none | DONE (worker_m3, 88 tests passed) |
| M4 | E2E Testing & 10-foot UI Hardening | Automated unit/integration tests and Playwright E2E test suite passing 100% | M1, M2, M3 | DONE (Gate 1 PASS: Reviewers APPROVE, Challengers APPROVE, Forensic Auditor CLEAN) |

## Interface Contracts
### `packages/contracts` ↔ `apps/tv-ui`
- `PersonCredit`:
  ```ts
  export type PersonCredit = {
    id?: string | number;
    name: string;
    role: 'actor' | 'director';
    character?: string;
    avatarUrl?: string;
  };
  ```
- `TvDetail`: extended with `actors?: string[]`, `directors?: string[]`, `castMembers?: PersonCredit[]`, `relatedMovies?: MovieSummary[]`.

### `MovieDetail` ↔ `App.tsx` & `CatalogPanel`
- `MovieDetailProps`:
  - `onSelectMovie: (movie: MovieSummary) => void`
  - `onSelectPerson?: (name: string, role: 'actor' | 'director') => void`
- `CatalogPanelProps`:
  - `initialQuery?: string`

### `TvPlayer` Audio Model
- `TvAudioTrackInfo`:
  ```ts
  export type TvAudioTrackInfo = {
    id: number;
    name: string;
    language?: string;
    channels?: string;
    isDefault?: boolean;
    badge?: string;
  };
  ```

## Code Layout
- `packages/contracts/src/index.ts`: Type definitions for `PersonCredit`, `TvDetail`.
- `apps/tv-ui/src/data/direct-movie-provider.ts`: Actor/director normalization, `getRelatedMovies` implementation.
- `apps/tv-ui/src/data/tmdb-service.ts`: Person avatar/credits lookup helper.
- `apps/tv-ui/src/components/movie-detail.tsx`: Cast & Crew and More Like This rendering with focus rows.
- `apps/tv-ui/src/components/catalog-panel.tsx`: Year & Sort filter rows, client-side sorting/filtering, D-pad navigation.
- `apps/tv-ui/src/components/player/tv-player.tsx`: Audio tracks state, HLS listeners, Audio & Subtitle dialog.
- `apps/tv-ui/src/styles/cinema-showcase.css`: Cast & Crew and Related Movies styling.
- `apps/tv-ui/src/styles/player.css`: Audio & Subtitles frosted glass modal styling.
- `tests/e2e/`: Automated test specs verifying all features.
