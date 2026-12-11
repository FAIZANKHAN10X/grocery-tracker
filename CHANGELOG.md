# Changelog

All notable changes to this project are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Apache-2.0 license, third-party notices, and open-source documentation:
  self-hosting guide, architecture, database, testing, privacy, FAQ,
  contributing, security, and support.
- Optional `NEXT_PUBLIC_ACCESS_CONTACT_URL` for the `/blocked` access-request
  button. Only `http(s):` and `mailto:` destinations are accepted; unset hides
  the button.
- Canonical agent handbook (`AGENTS.md`) with pointers for Claude Code, Gemini/
  Antigravity, and GitHub Copilot.

### Changed

- Developer and product docs reorganized under `docs/`.
- Performance script requires an explicit base URL instead of defaulting to a
  private deployment.

### Removed

- Personal support shortcuts, promotional access copy, and third-party contact
  details from the Settings and blocked screens.
- Historical internal verification notes and agent scratch files.

## [5.0.0] — 2026-12-10

### Changed

- Extended the Velto visual language across purchases, purchase detail and
  entry, credit ledger, payments, stores, reports, settings, auth, blocked and
  offline screens, overlays, and route states.
- Refined responsive composition, financial hierarchy, shared surfaces, and
  route-matched loading, empty, and error states in both themes.
- Preserved the optical-refraction dock, elastic motion, accessibility
  fallbacks, authentication, financial logic, caching, and PWA lifecycle.

### Verified

- 269 tests across 22 files, lint and TypeScript checks, and a production
  build with all 17 routes.

## [4.0.0] — 2026-11-30

### Added

- System Ledger design across all screens.
- Elastic bottom dock with spring-driven indicator, scroll minimization,
  re-tap-to-top, and reduced-motion guards.
- Session-scoped data cache, pagination past the PostgREST row cap, search
  debounce, and immediate invalidation after mutations.
- Per-commit service-worker cache identity.

## Earlier versions

See the repository tags (`v1.0.0` through `v3.0.0`) for earlier release
history.
