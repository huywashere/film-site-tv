# FlexPhim TV web parity implementation plan

> **For agentic workers:** Use executing-plans to implement this plan task-by-task.

**Goal:** Preserve the black TV interface while sharing the web catalog, all available sources, accounts, history and watchlist.

**Architecture:** React/Vite remains the TV client. A versioned TV facade in the existing Nest API reuses canonical movie aggregation and user services. Provider URLs and per-provider normalization remain server responsibilities. Native HLS/MP4 and embedded sources expose explicit capabilities; unsupported embedded controls must not be presented as working.

**Tech Stack:** Existing TypeScript, React, Vite, NestJS, hls.js and workspace packages.

**Spec:** User approved shared catalog and accounts, full source availability, remote-first interaction, and preservation of the current black TV palette.

## Global constraints

- Never push without an explicit user request.
- Preserve black backgrounds, frosted surfaces, D-pad focus and reduced-motion support.
- Never play fixture video under a real movie's identity.
- Never bypass Turnstile, authentication or server authorization for TV.
- Keep secrets and signed playback URLs out of persistent storage and logs.
- Physical-device long playback is required before calling a release stable.
- Work in the user-selected TV directory; backend changes remain in its existing web repository. No deployment is implied by local implementation.

## Review focus

- Provider outage must produce an actionable error, not unrelated playback.
- Empty/malformed catalog and episode responses must not crash the client.
- D-pad must reach source, episode, subtitle and playback actions and restore focus after dialogs.
- History and favorites must remain isolated to the authenticated web account.
- Expired sources and older TV browser APIs require bounded recovery and explicit capability handling.

## Tasks

- [x] Add tested TV facade endpoints over existing movie aggregation and user services; preserve provider identity, sources, episode identity and HLS/embed capabilities.
- [x] Extend contracts and API client with schema checks, cancellation compatibility, catalog/search/detail/session/account/history/watchlist operations.
- [x] Replace direct provider fetching and fixture playback with the TV facade and explicit loading/error/demo boundaries.
- [x] Connect account authorization through the existing web identity without disabling its challenge or 2FA; synchronize real progress and favorites.
- [x] Adapt the black TV home, catalog, search and detail screens to the web's data and navigation structure.
- [x] Complete player focus scopes, source and episode selection, subtitles, resume, bounded retries and account progress persistence.
- [x] Verify backend unit tests, TV quality gate, browser flows and source capability cases. Record sources requiring device-specific embed verification.

## Execution ledger

- Baseline: TV lint, typecheck, nine spatial-navigation unit tests, build and four browser tests passed during the preceding architecture audit. Runtime player focus failed a separate manual D-pad check.
- Existing backend login requires Turnstile and uses HTTP-only cookies. Device authorization must preserve these controls; do not implement a token-returning password-login shortcut.
- Existing movie aggregation supports KKPhim, OPhim, NguonC, VSMov, ViCDN, Xink/VodPhim and first-party sources; consume its normalized server groups rather than duplicate providers on TV.

## Verification and delivery (2026-11-04)

- TV quality gate: lint, workspace typecheck, 12 unit tests and production build passed.
- Browser suite: 16 tests at 1920x1080 and 1280x720 passed, including source groups, search, error boundaries, device-code presentation and player drawer focus restoration.
- API build and three targeted Jest suites (7 tests) passed. Web TypeScript check passed.
- Live read-only gateway integration returned eight rails. Sample movie ga-kim-thoa-ga-tram-vang exposed five servers, 134 episodes across KKPhim, NguonC and VSMov. This verifies aggregation, not long playback of every provider.
- Local preview with actual gateway catalog: http://127.0.0.1:4180 (temporary read-only integration harness; authentication intentionally unavailable there). Screenshot: C:/Users/Win11/AppData/Local/Temp/flexphim-tv-live-20261104.png. Logo loaded, eight rails, zero horizontal document overflow at 1080p.
- No commit, push or deployment performed. Production requires deploying the API module and web activation page together with the TV build and same-origin API proxy. Keep device/auth endpoints uncacheable.
- Native platform shells and secure credential storage adapters remain future work. Sessions are memory-only and require pairing after app restart. Embedded players have provider-dependent remote controls; real-device long playback remains required before declaring stability.
- Vite reports an existing large main bundle warning (about 864 KB uncompressed); this is not a physical-device startup benchmark.
